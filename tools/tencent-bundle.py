"""Publish a root-path site beside the project-path GitHub Pages build."""
import base64
import hashlib
import json
import os
import zipfile
from pathlib import Path


def check_plugins(plugins, releases):
    signed = {(asset["browser_download_url"], asset["digest"])
              for release in releases for asset in release["assets"]}
    for plugin in plugins:
        if plugin["id"] in ("global_live", "domestic_live"):
            continue  # Retired bundles remain available outside the store.
        if (plugin["download"], "sha256:" + plugin["sha256"]) not in signed:
            raise ValueError("Waiting for signed plugin release: " + plugin["id"])


def package(root, pages, inputs, number):
    for name, expected in inputs["catalogs"].items():
        data = (root / "catalog" / name).read_bytes()
        if hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest() != expected:
            raise ValueError("Signed catalog changed during sync or is stale: " + name)
    output = pages / "sync"
    output.mkdir()
    shared = {}
    archive = output / "site.zip"
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as bundle:
        for path in sorted(root.rglob("*")):
            if path.is_symlink():
                raise ValueError("Unexpected symlink")
            if not path.is_file():
                continue
            key = path.relative_to(root).as_posix()
            data = path.read_bytes()
            # Media is already served by Pages. Fetch it only when the local hash changes.
            if path.suffix in {".webp", ".mp4"} and (pages / key).read_bytes() == data:
                shared[key] = hashlib.sha256(data).hexdigest()
            else:
                bundle.writestr(key, data)
        bundle.writestr("shared.json", json.dumps(shared))
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    archive.rename(output / (digest + ".zip"))
    manifest = dict(inputs, revision=number, sha256=digest)
    (output / "current.json").write_text(json.dumps(manifest), encoding="utf-8")
    print("Published root package", number, digest, "shared assets", len(shared))


if __name__ == "__main__":
    metadata = json.loads(Path("work/inputs.json").read_bytes())
    software = json.loads(Path("docs/data/software-release.json").read_bytes())
    if metadata["software"] != software["tag"]:
        raise ValueError("Software release changed during sync")
    envelope = json.loads(Path("work-pages/catalog/stable.json").read_bytes())
    stable = json.loads(base64.b64decode(envelope["payload"], validate=True))
    check_plugins(json.loads(Path("docs/data/plugins.json").read_bytes()), stable["releases"])
    package(Path("docs/.vitepress/dist"), Path("work-pages"), metadata, int(os.environ["GITHUB_RUN_NUMBER"]))
