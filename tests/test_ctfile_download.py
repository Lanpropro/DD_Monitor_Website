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
