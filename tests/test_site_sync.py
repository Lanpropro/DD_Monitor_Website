import hashlib
import json
import os
import runpy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from deployment import pull

bundle = runpy.run_path("tools/tencent-bundle.py")
package = bundle["package"]


class SiteSync(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name)
        self.pages, self.site, self.state = [self.base / p for p in ("pages", "site", "state")]
        for folder in (self.pages, self.site, self.state):
            folder.mkdir()
        for folder in (self.pages, self.site):
            (folder / "poster.webp").write_bytes(b"image")
        (self.site / "index.html").write_bytes(b"new")
        self.info = dict(commit="a" * 40, software="v1.1.3", catalogs={})
        self.requests = []

    def fetch(self, path, limit):
        self.requests.append(path)
        return (self.pages / path).read_bytes()

    def test_paths(self):
        for name in ("/abs", "../bad", "a/../file", "a\\b", "a/.hidden", "a//b"):
            with self.assertRaises(ValueError):
                pull.validate_name(name)

    def test_software_order(self):
        self.assertGreater(pull.version("v1.10"), pull.version("v1.9.8"))
        self.assertGreater(pull.version("v1.1.2-hotfix.1"), pull.version("v1.1.2"))

    def test_retry_timeout_discards_partial_response(self):
        timeout = pull.subprocess.CalledProcessError(28, "curl", output=b"partial")
        with patch.object(pull.subprocess, "check_output", side_effect=[timeout, b"complete"]) as run:
            self.assertEqual(pull.fetch("poster.webp", pull.LIMIT), b"complete")
            self.assertEqual(run.call_count, 2)
            self.assertIn("240", run.call_args.args[0])
        failure = pull.subprocess.CalledProcessError(22, "curl")
        with patch.object(pull.subprocess, "check_output", side_effect=failure) as run:
            with self.assertRaises(pull.subprocess.CalledProcessError):
                pull.fetch("sync/current.json", 16384)
            self.assertEqual(run.call_count, 1)
            self.assertIn("30", run.call_args.args[0])

    def test_resume_same_digest_across_timer_runs(self):
        path = "sync/" + pull.sha(b"complete") + ".zip"
        stale = self.state / ("b" * 64 + ".part")
        stale.write_bytes(b"stale")

        def transfer(args):
            part = Path(args[args.index("--output") + 1])
            self.assertEqual(args[args.index("--continue-at") + 1], "-")
            self.assertFalse(stale.exists())
            if not part.exists():
                part.write_bytes(b"comp")
            self.assertEqual(part.read_bytes(), b"comp")
            if download.call_count == 7:
                part.write_bytes(b"complete")
                return pull.subprocess.CompletedProcess(args, 0)
            return pull.subprocess.CompletedProcess(args, 28)

        with patch.object(pull.subprocess, "run", side_effect=transfer) as download:
            with self.assertRaises(pull.subprocess.CalledProcessError):
                pull.fetch_archive(path, 100, self.state)
            self.assertEqual(pull.fetch_archive(path, 100, self.state), b"complete")
        self.assertEqual(list(self.state.glob("*.part")), [])

    def test_catalog_must_cover_downloads_except_legacy_bundles(self):
        plugin = dict(id="example", download="url", sha256="abc")
        releases = [dict(assets=[dict(browser_download_url="url", digest="sha256:abc")])]
        bundle["check_plugins"]([plugin, dict(id="global_live"), dict(id="domestic_live")], releases)
        with self.assertRaises(ValueError):
            bundle["check_plugins"]([dict(plugin, sha256="bad")], releases)

    def test_bad_source_catalog(self):
        (self.site / "catalog").mkdir()
        (self.site / "catalog/stable.json").write_bytes(b"incorrect")
        self.info["catalogs"] = {"stable.json": "0" * 40}
        with self.assertRaises(ValueError):
            package(self.site, self.pages, self.info, 1)

    def test_manifest_and_cache(self):
        package(self.site, self.pages, self.info, 1)
        manifest = json.loads(self.fetch("sync/current.json", 0))
        blob = self.fetch("sync/" + manifest["sha256"] + ".zip", 0)
        self.assertEqual(hashlib.sha256(blob).hexdigest(), manifest["sha256"])
        pull.unpack(blob, self.state, self.site, self.fetch)
        self.assertEqual(len(self.requests), 2)
        self.assertEqual((self.state / "poster.webp").read_bytes(), b"image")
        (self.pages / "poster.webp").write_bytes(b"damaged")
        with self.assertRaises(ValueError):
            pull.unpack(blob, self.base / "other", self.base / "missing", self.fetch)

    @unittest.skipIf(os.name == "nt", "Production symlink semantics require Linux")
    def test_switch_retry_noop_and_rollback(self):
        old = self.base / "old"
        old.mkdir()
        live = self.state / "live"
        live.symlink_to(old)
        package(self.site, self.pages, self.info, 2)
        with self.assertRaises(ValueError):
            pull.sync(self.state, self.fetch, lambda _: None)
        self.assertEqual(live.resolve(), old)
        with patch.object(pull, "validate"):
            with self.assertRaisesRegex(RuntimeError, "failed"):
                pull.sync(self.state, self.fetch, lambda _: self.fail_health())
            self.assertEqual(live.resolve(), old)
            pull.sync(self.state, self.fetch, lambda root: self.assertEqual(live.resolve(), root))
            self.assertEqual((live / "index.html").read_bytes(), b"new")
            self.requests.clear()
            pull.sync(self.state, self.fetch, lambda _: self.fail("Unexpected deploy"))
            self.assertEqual(self.requests, ["sync/current.json"])
            receipt = self.pages / "sync/current.json"
            info = json.loads(receipt.read_bytes())
            (receipt.parent / ("a" * 64 + ".zip")).write_bytes(b"bad")
            for rev in (1, 3):
                receipt.write_text(json.dumps(dict(info, revision=rev, sha256="a" * 64)))
                with self.assertRaisesRegex(ValueError, "Stale|checksum"):
                    pull.sync(self.state, self.fetch)
                self.assertEqual((live / "index.html").read_bytes(), b"new")

    def fail_health(self):
        raise RuntimeError("failed")

    @unittest.skipUnless(Path("docs/.vitepress/dist/catalog/stable.json").exists(), "Requires signed release")
    def test_real_catalog_and_modified_signature(self):
        root = Path("docs/.vitepress/dist")
        self.assertGreater(pull.verify_catalogs(root), 0)
        (self.site / "catalog").mkdir()
        obj = json.loads((root / "catalog/stable.json").read_bytes())
        obj["signature"] = "AAAA" + obj["signature"][4:]
        (self.site / "catalog/stable.json").write_text(json.dumps(obj))
        with self.assertRaises(pull.subprocess.CalledProcessError):
            pull.verify_catalogs(self.site)
