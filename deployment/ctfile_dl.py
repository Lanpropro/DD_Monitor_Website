"""Redirect public /dl/<asset> links to temporary ctfile download URLs.

Only assets listed in the server-side mapping are served.  The owner's ctfile
session cookie is read from a private state file and rolled forward when the
v4 token endpoint rotates it.  The actual file transfer happens on ctfile's
hosts; this service never reads the download body.
"""
from __future__ import annotations

import json
import os
import re
import ssl
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timezone
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from http.client import HTTPMessage

API_BASE = "https://api.ctfile.com"
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0"
)
DEFAULT_COOKIE_FILE = Path("/var/lib/ddmonitor-dl/ctfile-session.json")
DEFAULT_FILES_FILE = Path("/etc/ddmonitor-dl/files.json")
DEFAULT_PORT = 18080
CACHE_SECONDS = 300
REQUEST_TIMEOUT = 20
MAX_RESPONSE_BYTES = 2_000_000
SLUG_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
ALLOWED_DOWNLOAD_SUFFIXES = (".ctcontents.com", ".ctfile.com", ".ctfile.net", ".ctfile.cn")


class UpstreamError(Exception):
    """An expected ctfile failure; the message is safe to log."""

    def __init__(self, message: str, code: int | None = None):
        super().__init__(message)
        self.code = code


@dataclass(frozen=True)
class FileEntry:
    slug: str
    fid: str
    name: str
    size: int
    fallback: str | None


@dataclass(frozen=True)
class FileConfig:
    files: dict[str, FileEntry]
    workspace_id: int


@dataclass(frozen=True)
class DownloadTarget:
    url: str
    name: str
    size: int


def normalize_fid(value: object) -> str:
    text = str(value or "").strip().lower()
    if text.startswith("f"):
        text = text[1:]
    if not text.isdigit():
        raise ValueError("invalid ctfile file id")
    return text


def validate_download_url(url: str) -> str:
    parsed = urllib.parse.urlsplit(url)
    host = (parsed.hostname or "").lower()
    if parsed.scheme != "https" or not host or not host.endswith(ALLOWED_DOWNLOAD_SUFFIXES):
        raise ValueError("unexpected ctfile download host")
    return url


def load_config(path: Path | str) -> FileConfig:
    with Path(path).open("r", encoding="utf-8") as handle:
        raw = json.load(handle)
    if not isinstance(raw, dict) or not isinstance(raw.get("files"), dict):
        raise ValueError("files mapping is missing")
    files: dict[str, FileEntry] = {}
    for slug, item in raw["files"].items():
        if not isinstance(slug, str) or not SLUG_PATTERN.fullmatch(slug):
            raise ValueError("invalid asset name")
        if not isinstance(item, dict):
            raise ValueError("invalid asset entry: " + slug)
        fallback = item.get("fallback")
        if fallback is not None:
            if not isinstance(fallback, str) or urllib.parse.urlsplit(fallback).scheme != "https":
                raise ValueError("fallback must be https")
        files[slug] = FileEntry(
            slug=slug,
            fid=normalize_fid(item.get("fid")),
            name=str(item.get("name") or slug),
            size=int(item.get("size") or 0),
            fallback=fallback,
        )
    if not files:
        raise ValueError("files mapping is empty")
    return FileConfig(files=files, workspace_id=int(raw.get("workspace_id") or 0))


def validate_metadata(entry: FileEntry, name: str, size: int) -> None:
    if entry.name and name and name != entry.name:
        raise UpstreamError("ctfile returned an unexpected name")
    if entry.size and size != entry.size:
        raise UpstreamError("ctfile returned an unexpected size")


class CookieStore:
    """Private cookie jar that follows Set-Cookie rotation from the v4 API."""

    def __init__(self, path: Path | str):
        self.path = Path(path)
        self._lock = threading.RLock()
        self._cookies: dict[str, str] = {}
        self.reload()

    def reload(self) -> None:
        with self._lock:
            with self.path.open("r", encoding="utf-8") as handle:
                raw = json.load(handle)
            if not isinstance(raw, dict):
                raise ValueError("cookie file must be an object")
            cookies = {str(name): str(value) for name, value in raw.items() if isinstance(value, str) and value}
            if not cookies.get("ctfile_session"):
                raise ValueError("cookie file has no ctfile_session")
            self._cookies = cookies

    def header(self) -> str:
        with self._lock:
            return "; ".join(f"{name}={value}" for name, value in self._cookies.items())

    def update_from_headers(self, headers: HTTPMessage) -> bool:
        changed = False
        with self._lock:
            for raw in headers.get_all("Set-Cookie") or []:
                jar = SimpleCookie()
                try:
                    jar.load(raw)
                except CookieError:
                    continue
                for name, morsel in jar.items():
                    if not name or not morsel.value:
                        continue
                    if self._cookies.get(name) != morsel.value:
                        self._cookies[name] = morsel.value
                        changed = True
            if changed:
                self._save()
        return changed

    def _save(self) -> None:
        data = json.dumps(self._cookies, ensure_ascii=False, indent=2) + "\n"
        temporary = self.path.with_name(self.path.name + ".tmp")
        descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        try:
            with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
                handle.write(data)
            os.replace(temporary, self.path)
        finally:
            try:
                temporary.unlink()
            except FileNotFoundError:
                pass


class CtfileClient:
    """Small v4 client used only to resolve a file id to a temporary address."""

    def __init__(self, cookies: CookieStore, workspace_id: int = 0, cache_seconds: int = CACHE_SECONDS):
        self.cookies = cookies
        self.workspace_id = int(workspace_id or 0)
        self.cache_seconds = cache_seconds
        self._lock = threading.RLock()
        self._token = ""
        self._token_expires = 0.0
        self._cache: dict[str, dict[str, object]] = {}
        self._ssl = ssl.create_default_context()

    def _request(self, path: str, payload: dict, token: str | None) -> dict:
        headers = {
            "User-Agent": USER_AGENT,
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "zh-CN,zh;q=0.9",
            "Content-Type": "application/json",
            "Origin": "https://drive.ctfile.com",
            "Referer": "https://drive.ctfile.com/",
            "Cookie": self.cookies.header(),
        }
        if token:
            headers["Authorization"] = f"Bearer {token}"
        request = urllib.request.Request(
            API_BASE + path,
            data=json.dumps(payload).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT, context=self._ssl) as response:
                self.cookies.update_from_headers(response.headers)
                raw = response.read(MAX_RESPONSE_BYTES)
        except urllib.error.HTTPError as error:
            if error.headers is not None:
                self.cookies.update_from_headers(error.headers)
            raise UpstreamError("ctfile HTTP error", error.code) from error
        except (urllib.error.URLError, TimeoutError, OSError) as error:
            raise UpstreamError("ctfile network error") from error
        try:
            result = json.loads(raw)
        except ValueError as error:
            raise UpstreamError("ctfile returned invalid JSON") from error
        if not isinstance(result, dict):
            raise UpstreamError("ctfile returned an invalid response")
        return result

    def _post(self, path: str, payload: dict, token: str | None) -> dict:
        result = self._request(path, payload, token)
        code = result.get("code")
        if code != 200:
            numeric = code if isinstance(code, int) else None
            raise UpstreamError("ctfile rejected the request", numeric)
        data = result.get("data")
        if not isinstance(data, dict):
            raise UpstreamError("ctfile response has no data")
        return data

    def _access_token(self, force: bool = False) -> str:
        with self._lock:
            now = time.time()
            if not force and self._token and now < self._token_expires - 60:
                return self._token
            try:
                data = self._post("/v4/user/auth/refresh-token", {}, None)
            except UpstreamError:
                self.cookies.reload()
                data = self._post("/v4/user/auth/refresh-token", {}, None)
            token = data.get("token")
            if not isinstance(token, str) or not token:
                raise UpstreamError("ctfile did not return a token")
            self._token = token
            self._token_expires = now + float(data.get("expires_in") or 900)
            return token

    def _authorized(self, path: str, payload: dict) -> dict:
        for attempt in range(2):
            token = self._access_token(force=attempt > 0)
            try:
                return self._post(path, payload, token)
            except UpstreamError as error:
                if error.code in (401, 403) and attempt == 0:
                    self._token = ""
                    self._token_expires = 0.0
                    continue
                raise
        raise UpstreamError("ctfile authentication failed", 401)

    def _resolve_workspace(self) -> int:
        with self._lock:
            if self.workspace_id:
                return self.workspace_id
            data = self._authorized("/v4/workspace/manage/list", {"start": 0, "pagesize": 100})
            workspaces = data.get("workspaces") or []
            if not workspaces or not isinstance(workspaces[0], dict):
                raise UpstreamError("ctfile account has no workspace")
            self.workspace_id = int(workspaces[0].get("id") or 0)
            if not self.workspace_id:
                raise UpstreamError("ctfile workspace id is invalid")
            return self.workspace_id

    def get_download(self, entry: FileEntry) -> DownloadTarget:
        with self._lock:
            now = time.time()
            cached = self._cache.get(entry.slug)
            if cached and cached.get("fid") == entry.fid and float(cached.get("valid_until", 0)) > now:
                return DownloadTarget(str(cached["url"]), str(cached["name"]), int(cached["size"]))
            workspace_id = self._resolve_workspace()
            data = self._authorized(
                "/v4/file/browse/stream",
                {"workspace_id": workspace_id, "file_id": entry.fid, "carrier": 0},
            )
            file_info = data.get("file")
            if not isinstance(file_info, dict):
                raise UpstreamError("ctfile did not return file metadata")
            url = file_info.get("downurl")
            name = str(file_info.get("name") or "")
            size = int(file_info.get("size") or 0)
            try:
                validate_download_url(str(url or ""))
            except ValueError as error:
                raise UpstreamError("ctfile returned an unsafe download URL") from error
            validate_metadata(entry, name, size)
            expires_at = float(data.get("expires_at") or 0)
            valid_until = now + self.cache_seconds
            if expires_at:
                valid_until = min(valid_until, expires_at - 60)
            if valid_until > now:
                self._cache[entry.slug] = {
                    "url": str(url),
                    "name": name,
                    "size": size,
                    "fid": entry.fid,
                    "valid_until": valid_until,
                }
            return DownloadTarget(str(url), name, size)


def host_of(url: str) -> str:
    try:
        return urllib.parse.urlsplit(url).hostname or ""
    except ValueError:
        return ""


class DownloadHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "ddmonitor-dl"
    sys_version = ""

    def log_message(self, format: str, *args: object) -> None:
        return

    def _send(self, status: int, body: str, headers: dict[str, str] | None = None) -> None:
        payload = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        for name, value in (headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(payload)

    def _redirect(self, target: str) -> None:
        self.send_response(307)
        self.send_header("Location", target)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _log(self, slug: str, status: int, host: str, source: str) -> None:
        print(json.dumps({
            "time": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "path": "/dl/" + slug,
            "status": status,
            "host": host,
            "source": source,
        }, ensure_ascii=False), flush=True)

    def do_GET(self) -> None:
        parsed = urllib.parse.urlsplit(self.path)
        if parsed.path == "/health":
            self._send(200, "ok\n")
            return
        if not parsed.path.startswith("/dl/") or parsed.query:
            self._send(404, "not found\n")
            return
        slug = urllib.parse.unquote(parsed.path[4:])
        if not SLUG_PATTERN.fullmatch(slug):
            self._send(404, "not found\n")
            return
        entry = self.server.files.get(slug)
        if entry is None:
            self._send(404, "not found\n")
            return
        try:
            target = self.server.client.get_download(entry)
        except UpstreamError as error:
            if entry.fallback:
                self._log(slug, 307, host_of(entry.fallback), "fallback")
                self._redirect(entry.fallback)
            else:
                self._log(slug, 503, "", "error")
                self._send(503, "upstream unavailable\n")
            return
        self._log(slug, 307, host_of(target.url), "ctfile")
        self._redirect(target.url)


class DownloadServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, address: tuple[str, int], files: dict[str, FileEntry], client: CtfileClient):
        super().__init__(address, DownloadHandler)
        self.files = files
        self.client = client


def build_server(
    port: int = DEFAULT_PORT,
    files_file: Path | str = DEFAULT_FILES_FILE,
    cookie_file: Path | str = DEFAULT_COOKIE_FILE,
) -> DownloadServer:
    config = load_config(files_file)
    cookies = CookieStore(cookie_file)
    client = CtfileClient(cookies, config.workspace_id)
    return DownloadServer(("127.0.0.1", port), config.files, client)


def main() -> None:
    port = int(os.environ.get("CTFILE_DL_PORT", DEFAULT_PORT))
    files_file = os.environ.get("CTFILE_DL_FILES", DEFAULT_FILES_FILE)
    cookie_file = os.environ.get("CTFILE_DL_COOKIES", DEFAULT_COOKIE_FILE)
    server = build_server(port, files_file, cookie_file)
    print(json.dumps({"event": "listening", "address": "127.0.0.1", "port": server.server_address[1],
                      "files": len(server.files)}, ensure_ascii=False), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
