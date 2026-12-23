import base64
import hashlib
import io
import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from contextlib import redirect_stdout
from pathlib import Path

from deployment import ctfile_dl


class FakeHeaders:
    def __init__(self, values):
        self.values = values

    def get_all(self, name):
        return self.values if name.lower() == "set-cookie" else []


class FakeClient:
    def __init__(self, target=None, error=None):
        self.target = target
        self.error = error
        self.calls = []

    def get_download(self, entry):
        self.calls.append(entry.slug)
        if self.error:
            raise self.error
        return self.target


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class CtfileDownload(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.base = Path(temporary.name)
        self.cookie_file = self.base / "ctfile-session.json"
        self.cookie_file.write_text(json.dumps({"ctfile_session": "session-value", "ct_uid": "uid"}), encoding="utf-8")
        self.files_file = self.base / "files.json"
        self.files_file.write_text(json.dumps({
            "workspace_id": 3868646,
            "files": {
                "sample.zip": {
                    "fid": "f17569921702030",
                    "name": "sample.zip",
                    "size": 3,
                    "fallback": "https://github.com/example/sample.zip",
                }
            },
        }), encoding="utf-8")
        self.config = ctfile_dl.load_config(self.files_file)

    def test_load_config_normalizes_fid(self):
        entry = self.config.files["sample.zip"]
        self.assertEqual(entry.fid, "17569921702030")
        self.assertEqual(self.config.workspace_id, 3868646)
        for value in ("", "f", "abc", "d123"):
            with self.assertRaises(ValueError):
                ctfile_dl.normalize_fid(value)

    def test_load_config_rejects_bad_mapping(self):
        cases = [
            {"files": {}},
            {"files": {"../bad": {"fid": "1"}}},
            {"files": {"ok": {"fid": "x"}}},
            {"files": {"ok": {"fid": "1", "fallback": "http://example.com/file"}}},
        ]
        for index, value in enumerate(cases):
            path = self.base / f"bad-{index}.json"
            path.write_text(json.dumps(value), encoding="utf-8")
            with self.assertRaises(ValueError):
                ctfile_dl.load_config(path)

    def test_manifest_overlays_seed_mapping(self):
        manifest = self.base / "ctfile-manifest.json"
        manifest.write_text(json.dumps({
            "workspace_id": 3868646,
            "files": {
                "sample.zip": {
                    "fid": "f999",
                    "name": "sample.zip",
                    "size": 3,
                    "fallback": "https://github.com/example/sample-v2.zip",
                },
                "DDMonitorSetup.exe": {
                    "fid": "f123",
                    "name": "DDMonitorSetup.exe",
                    "size": 42,
                    "fallback": "https://github.com/Lanpropro/DD_Monitor_CE/releases/download/v1.1.5/DDMonitorSetup.exe",
                },
            },
        }), encoding="utf-8")
        merged = ctfile_dl.merge_configs(self.config, ctfile_dl.load_config(manifest))
        self.assertEqual(merged.files["sample.zip"].fid, "999")
        self.assertEqual(merged.files["sample.zip"].fallback, "https://github.com/example/sample-v2.zip")
        self.assertEqual(merged.files["DDMonitorSetup.exe"].fid, "123")
        self.assertEqual(merged.workspace_id, 3868646)

    def test_download_url_must_use_platform_host(self):
        self.assertEqual(ctfile_dl.validate_download_url("https://a.ctcontents.com/file"), "https://a.ctcontents.com/file")
        for value in ("http://a.ctcontents.com/file", "https://example.com/file", "https://evil-ctcontents.com/file"):
            with self.assertRaises(ValueError):
                ctfile_dl.validate_download_url(value)

    def test_metadata_mismatch_is_rejected(self):
        entry = self.config.files["sample.zip"]
        ctfile_dl.validate_metadata(entry, "sample.zip", 3)
        with self.assertRaises(ctfile_dl.UpstreamError):
            ctfile_dl.validate_metadata(entry, "other.zip", 3)
        with self.assertRaises(ctfile_dl.UpstreamError):
            ctfile_dl.validate_metadata(entry, "sample.zip", 4)

    def test_cookie_rotation_is_persisted(self):
        store = ctfile_dl.CookieStore(self.cookie_file)
        changed = store.update_from_headers(FakeHeaders([
            "ctfile_session=rotated; Path=/; HttpOnly; Secure",
            "ct_uid=new-uid; Path=/",
        ]))
        self.assertTrue(changed)
        self.assertIn("ctfile_session=rotated", store.header())
        self.assertIn("ct_uid=new-uid", store.header())
        saved = json.loads(self.cookie_file.read_text(encoding="utf-8"))
        self.assertEqual(saved["ctfile_session"], "rotated")
        self.assertEqual(saved["ct_uid"], "new-uid")

    def test_load_credentials(self):
        missing = self.base / "missing-credentials.json"
        self.assertIsNone(ctfile_dl.load_credentials(missing))
        path = self.base / "credentials.json"
        path.write_text(json.dumps({"email": "user@example.com", "password": "secret"}), encoding="utf-8")
        credentials = ctfile_dl.load_credentials(path)
        self.assertEqual(credentials.email, "user@example.com")
        self.assertEqual(credentials.password, "secret")
        for value in ({"email": "", "password": "x"}, {"email": "a"}, [], {"email": "a", "password": ""}):
            path.write_text(json.dumps(value), encoding="utf-8")
            with self.assertRaises(ValueError):
                ctfile_dl.load_credentials(path)

    def test_altcha_solver_and_token(self):
        nonce = bytes(range(16))
        salt = bytes(range(16, 32))
        expected_counter = 5
        cost = 10
        key_length = 32
        derived = hashlib.pbkdf2_hmac(
            "sha256", nonce + expected_counter.to_bytes(4, "big"), salt, cost, key_length
        ).hex()
        challenge = {
            "parameters": {
                "nonce": nonce.hex(),
                "salt": salt.hex(),
                "keyPrefix": derived[:8],
                "cost": cost,
                "keyLength": key_length,
            },
            "signature": "signature-value",
        }
        solution = ctfile_dl.solve_altcha(challenge)
        self.assertEqual(solution["counter"], expected_counter)
        self.assertEqual(solution["derivedKey"], derived)
        decoded = json.loads(base64.b64decode(ctfile_dl.build_altcha_token(challenge)))
        self.assertEqual(decoded["challenge"]["signature"], "signature-value")
        self.assertEqual(decoded["solution"]["counter"], expected_counter)

    def test_cookie_store_can_start_empty_and_replace(self):
        missing = self.base / "missing-cookies.json"
        store = ctfile_dl.CookieStore(missing, allow_empty=True)
        self.assertFalse(store.has_session())
        store.replace({"ctfile_session": "fresh", "ct_uid": "fresh-uid"})
        self.assertTrue(store.has_session())
        saved = json.loads(missing.read_text(encoding="utf-8"))
        self.assertEqual(saved["ctfile_session"], "fresh")
        self.assertEqual(saved["ct_uid"], "fresh-uid")

    def test_auto_login_replaces_invalid_session(self):
        store = ctfile_dl.CookieStore(self.cookie_file)
        credentials = ctfile_dl.LoginCredentials("user@example.com", "secret")
        client = ctfile_dl.CtfileClient(store, 3868646, credentials=credentials)
        login_calls = []

        def fake_login_flow(value):
            login_calls.append(value)
            return {"ctfile_session": "fresh", "ct_uid": "fresh-uid"}

        def fake_post(path, payload, token):
            if "ctfile_session=fresh" not in store.header():
                raise ctfile_dl.UpstreamError("ctfile rejected the request", 401)
            return {"token": "fresh-token", "expires_in": 900}

        client._login_flow = fake_login_flow
        client._post = fake_post
        output = io.StringIO()
        with redirect_stdout(output):
            token = client._access_token()
        self.assertEqual(token, "fresh-token")
        self.assertEqual(len(login_calls), 1)
        saved = json.loads(self.cookie_file.read_text(encoding="utf-8"))
        self.assertEqual(saved["ctfile_session"], "fresh")
        self.assertEqual(saved["ct_uid"], "fresh-uid")
        self.assertNotIn("secret", output.getvalue())
        self.assertNotIn("user@example.com", output.getvalue())

    def test_failed_login_enters_cooldown(self):
        store = ctfile_dl.CookieStore(self.cookie_file)
        client = ctfile_dl.CtfileClient(store, 3868646, credentials=ctfile_dl.LoginCredentials("user@example.com", "secret"))
        login_calls = []

        def fail_login(value):
            login_calls.append(value)
            raise ctfile_dl.UpstreamError("ctfile login rejected")

        def fail_refresh(path, payload, token):
            raise ctfile_dl.UpstreamError("ctfile rejected the request", 401)

        client._login_flow = fail_login
        client._post = fail_refresh
        with self.assertRaises(ctfile_dl.UpstreamError):
            client._access_token()
        self.assertEqual(len(login_calls), 1)
        with self.assertRaises(ctfile_dl.UpstreamError):
            client._access_token()
        self.assertEqual(len(login_calls), 1)

    def start_server(self, client, files_file=None):
        server = ctfile_dl.DownloadServer(("127.0.0.1", 0), self.config.files, client)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        return server

    def request(self, server, path):
        opener = urllib.request.build_opener(NoRedirect)
        url = f"http://127.0.0.1:{server.server_address[1]}{path}"
        with self.assertRaises(urllib.error.HTTPError) as context:
            opener.open(url, timeout=5)
        return context.exception

    def test_redirect_uses_platform_url_and_hides_it_in_logs(self):
        target = ctfile_dl.DownloadTarget(
            "https://91-cucc-data.ctcontents.com/file?signature=secret-value",
            "sample.zip",
            3,
        )
        client = FakeClient(target=target)
        server = self.start_server(client)
        output = io.StringIO()
        with redirect_stdout(output):
            response = self.request(server, "/dl/sample.zip")
        self.assertEqual(response.code, 307)
        self.assertEqual(response.headers["Location"], target.url)
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertEqual(client.calls, ["sample.zip"])
        self.assertIn("/dl/sample.zip", output.getvalue())
        self.assertNotIn("secret-value", output.getvalue())
        self.assertNotIn("ctfile_session", output.getvalue())

    def test_unknown_asset_is_not_a_redirect(self):
        server = self.start_server(FakeClient())
        response = self.request(server, "/dl/unknown.zip")
        self.assertEqual(response.code, 404)
        self.assertEqual(response.headers.get("Location"), None)

    def test_upstream_failure_falls_back_to_github(self):
        server = self.start_server(FakeClient(error=ctfile_dl.UpstreamError("boom")))
        response = self.request(server, "/dl/sample.zip")
        self.assertEqual(response.code, 307)
        self.assertEqual(response.headers["Location"], "https://github.com/example/sample.zip")

    def test_upstream_failure_without_fallback_is_503(self):
        raw = json.loads(self.files_file.read_text(encoding="utf-8"))
        del raw["files"]["sample.zip"]["fallback"]
        self.files_file.write_text(json.dumps(raw), encoding="utf-8")
        self.config = ctfile_dl.load_config(self.files_file)
        server = self.start_server(FakeClient(error=ctfile_dl.UpstreamError("boom")))
        response = self.request(server, "/dl/sample.zip")
        self.assertEqual(response.code, 503)


if __name__ == "__main__":
    unittest.main()
