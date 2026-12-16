"""Pull only the tested static payload. Never execute code from the published site."""
import base64
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import zipfile
from pathlib import Path
from urllib.parse import quote

BASE = "https://lanpropro.github.io/DD_Monitor_Website/"
STATE = Path("/var/lib/ddmonitor-sync")
KEY = "cMAWXdIEmvgTHkG7Qne4MkpdZeWha6TgcT6yr5BocEQ="
LIMIT = 128 * 1024 * 1024
CHECKS = {"": "index.html", "download": "download.html", "plugins/": "plugins/index.html",
          "catalog/stable.json": "catalog/stable.json", "catalog/preview.json": "catalog/preview.json",
          "gongan.png": "gongan.png"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def fetch_archive(path, limit, state=STATE):
    digest = Path(path).stem
    require(re.fullmatch(r"[a-f0-9]{64}", digest) and path == f"sync/{digest}.zip", "Bad archive path")
    partial = state / (digest + ".part")
    for stale in state.glob("*.part"):
        if stale != partial and re.fullmatch(r"[a-f0-9]{64}", stale.stem):
            stale.unlink()
    for _ in range(6):
        # A stalled connection must not discard bytes from previous timer runs.
        result = subprocess.run(["curl", "-fsS", "--connect-timeout", "15", "--max-time", "40",
                                 "--speed-limit", "2048", "--speed-time", "20", "--max-filesize", str(limit),
                                 "--continue-at", "-", "--output", str(partial), BASE + path])
        if partial.exists() and partial.stat().st_size > limit:
            partial.unlink()
            raise ValueError("Archive exceeds size limit")
        if result.returncode == 0:
            data = partial.read_bytes()
            partial.unlink()
            return data  # sync verifies the complete checksum before unpacking.
        if result.returncode not in (6, 7, 18, 28, 35, 52, 56):
            partial.unlink(missing_ok=True)
            result.check_returncode()
    result.check_returncode()


def fetch(path, limit):
    if path.endswith(".zip"):
        return fetch_archive(path, limit)
    timeout = "30" if path == "sync/current.json" else "240"
    command = ["curl", "-fsS", "--connect-timeout", "20", "--max-time", timeout,
               "--max-filesize", str(limit), BASE + quote(path, safe="/@")]
    try:
        return subprocess.check_output(command)
    except subprocess.CalledProcessError as error:
        if error.returncode not in (6, 7, 18, 28, 35, 52, 56):
            raise
    # A fresh pipe discards the previous partial body before retrying.
    return subprocess.check_output(command)


def validate_name(name):
    require(name and "\\" not in name and not name.startswith("/") and
            all(p and not p.startswith(".") for p in name.split("/")), "Unsafe static path")


def unpack(data, target, previous, request):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        require(len(z.infolist()) < 3000 and sum(i.file_size for i in z.infolist()) <= LIMIT,
                "Invalid site size")
        for name in z.namelist():
            validate_name(name)
            if name == "shared.json":
                continue
            path = target / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open("xb") as out:
                out.write(z.read(name))
        media = json.loads(z.read("shared.json"))
        require(len(media) < 1000, "Too many media files")
        total = 0
        for name, digest in media.items():
            validate_name(name)
            require(name.endswith((".webp", ".mp4")), "Invalid shared file")
            source = previous / name
            content = source.read_bytes() if source.is_file() else b""
            if not content or sha(content) != digest:
                content = request(name, LIMIT)
            total += len(content)
            require(total <= LIMIT and sha(content) == digest, "Bad media: " + name)
            path = target / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open("xb") as out:
                out.write(content)


def verify_catalogs(root):
    stamps = set()
    for channel in ("stable", "preview"):
        envelope = json.loads((root / "catalog" / (channel + ".json")).read_bytes())
        payload = base64.b64decode(envelope["payload"], validate=True)
        signature = base64.b64decode(envelope["signature"], validate=True)
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            (d / "key").write_bytes(bytes.fromhex("302a300506032b6570032100") + base64.b64decode(KEY))
            (d / "sig").write_bytes(signature)
            (d / "data").write_bytes(payload)
            subprocess.run(["openssl", "pkeyutl", "-verify", "-pubin", "-inkey", "key", "-keyform",
                            "DER", "-rawin", "-in", "data", "-sigfile", "sig"], check=True, cwd=d)
        obj = json.loads(payload)
        require(obj["schema"] == 1 and obj["repository"] == "Lanpropro/DD_Monitor_Plugins"
                and obj["channel"] == channel and obj["releases"], "Wrong catalog")
        stamps.add(obj["generated_at"])
    require(len(stamps) == 1, "Mixed catalog generations")
    stamp = stamps.pop()
    require(time.time() - 14 * 86400 <= stamp <= time.time() + 600, "Catalog expired")
    return stamp


def validate(root, info, old):
    home = (root / "index.html").read_text(encoding="utf-8")
    link = "https://github.com/Lanpropro/DD_Monitor_CE/releases/download/" + info["software"] + "/DDMonitorSetup.exe"
    require(all(s in home for s in ("个人工具助手", "浙ICP备2026109212号-1", "浙公网安备33019202003453号",
                                    "webSearch?code=33019202003453", link, 'src="/gongan.png"'))
            and "/DD_Monitor_Website/assets/" not in home, "Missing filing, release or domain root")
    require(link in (root / "download.html").read_text(encoding="utf-8"), "Wrong installer")
    stamp = verify_catalogs(root)
    prior = old / "catalog/stable.json"
    if prior.is_file():
        last = json.loads(base64.b64decode(json.loads(prior.read_bytes())["payload"]))["generated_at"]
        require(stamp >= last, "Refusing older catalog")
        if stamp == last:
            for name in ("catalog/stable.json", "catalog/preview.json"):
                require((root / name).read_bytes() == (old / name).read_bytes(), "Catalog conflict")


def health(root):
    for url, file in CHECKS.items():
        body = subprocess.check_output(["curl", "-fsS", "--max-time", "5", "--noproxy", "*",
                                        "--resolve", "ddmonitor.top:443:127.0.0.1", "https://ddmonitor.top/" + url])
        require(body == (root / file).read_bytes(), "HTTPS mismatch: " + file)


def switch(live, target):
    tmp = live.with_name("next")
    tmp.unlink(missing_ok=True)
    tmp.symlink_to(target, target_is_directory=True)
    tmp.replace(live)


def version(tag):
    match = re.fullmatch(r"v(\d+)\.(\d+)(?:\.(\d+))?(?:-hotfix\.(\d+))?", tag)
    require(match, "Unexpected software version")
    return tuple(map(int, match.groups("0")))


def sync(state=STATE, request=fetch, check=health):
    live = state / "live"
    old = live.resolve(strict=True)
    receipt = state / "installed.json"
    prior = json.loads(receipt.read_bytes()) if receipt.exists() else {}
    if prior:
        installed = state / ("release-" + str(prior["revision"]) + "-" + prior["sha256"][:12])
        if old != installed:
            require(installed.is_dir(), "Last healthy release missing")
            switch(live, installed)
            old = installed
    info = json.loads(request("sync/current.json", 16384))
    digest, revision = info["sha256"], info["revision"]
    require(re.fullmatch("[0-9a-f]{64}", digest) and type(revision) is int and revision > 0,
            "Bad release identifier")
    require(version(info["software"]) >= version(prior.get("software", "v0.0")), "Software downgrade")
    if revision <= prior.get("revision", 0):
        require(revision == prior["revision"] and digest == prior["sha256"], "Stale or conflicting release")
        print("Already current", revision, info["software"])
        return
    data = request("sync/" + digest + ".zip", LIMIT)
    require(sha(data) == digest, "Wrong archive checksum")
    with tempfile.TemporaryDirectory(dir=state) as tmp:
        root = Path(tmp) / "site"
        root.mkdir(mode=0o755)
        unpack(data, root, old, request)
        validate(root, info, old)
        candidate = state / ("release-" + str(revision) + "-" + digest[:12])
        if candidate == old:
            check(old)
            receipt.write_text(json.dumps(info), encoding="utf-8")
            return
        if candidate.exists():
            shutil.rmtree(candidate)
        root.rename(candidate)
    new_receipt = state / "pending.json"
    new_receipt.write_text(json.dumps(info), encoding="utf-8")
    switch(live, candidate)
    try:
        check(candidate)
        new_receipt.replace(receipt)
    except BaseException:
        switch(live, old)
        raise
    print("Deployed", revision, info["software"], info["commit"], digest)
    for path in state.glob("release-*"):
        if re.fullmatch(r"release-\d+-[a-f0-9]{12}", path.name) and path not in (old, candidate):
            shutil.rmtree(path)


if __name__ == "__main__":
    os.umask(0o022)
    sync()
