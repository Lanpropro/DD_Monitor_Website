"""Redirect public /dl/<asset> links to temporary ctfile download URLs.

Only assets listed in the server-side mapping are served.  The service keeps a
private ctfile v4 session cookie file and, when that session is invalid, logs
in again with the website account credentials in a separate private file.  The
login follows the ctfile altcha flow used by the existing Backend service.  The
actual file transfer happens on ctfile's hosts; this service never reads the
download body.
"""
from __future__ import annotations

import base64
import hashlib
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
from http.cookiejar import CookieJar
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
DEFAULT_MANIFEST_FILE = Path("/var/lib/ddmonitor-sync/live/ctfile-manifest.json")
MAPPING_REFRESH_SECONDS = 60
DEFAULT_PORT = 18080
CACHE_SECONDS = 300
REQUEST_TIMEOUT = 20
MAX_RESPONSE_BYTES = 2_000_000
SLUG_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
ALLOWED_DOWNLOAD_SUFFIXES = (".ctcontents.com", ".ctfile.com", ".ctfile.net", ".ctfile.cn")
DEFAULT_CREDENTIALS_FILE = Path("/var/lib/ddmonitor-dl/ctfile-login.json")
LOGIN_CAPTCHA_URL = API_BASE + "/public/captcha/altcha?act=login"
LOGIN_URL = API_BASE + "/public/login/login"
LOGIN_REF = "https://app.ctfile.com/#/public/all"
LOGIN_COOLDOWN_SECONDS = 300
LOGIN_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36"
)
LOGIN_HEADERS = {
    "User-Agent": LOGIN_USER_AGENT,
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "zh-CN,zh;q=0.9",
    "Content-Type": "application/json",
    "Origin": "https://www.ctfile.com",
    "Referer": "https://www.ctfile.com/login",
    "Connection": "keep-alive",
}
ALTCHA_MAX_COUNTER = 500_000
ALTCHA_TIME_BUDGET = 120.0


class UpstreamError(Exception):
    """An expected ctfile failure; the message is safe to log."""

    def __init__(self, message: str, code: int | None = None):
        super().__init__(message)
        self.code = code


@dataclass(frozen=True)
class LoginCredentials:
    email: str
    password: str


def load_credentials(path: Path | str) -> LoginCredentials | None:
    """Load the website ctfile login credentials; missing file disables auto-login."""
    file = Path(path)
    if not file.exists():
        return None
    try:
        raw = json.loads(file.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise ValueError("ctfile login credentials file is invalid") from error
    if not isinstance(raw, dict):
        raise ValueError("ctfile login credentials file is invalid")
    email = str(raw.get("email") or "").strip()
    password = str(raw.get("password") or "")
    if not email or not password:
        raise ValueError("ctfile login credentials are incomplete")
    return LoginCredentials(email=email, password=password)


def solve_altcha(
    challenge: dict,
    max_counter: int = ALTCHA_MAX_COUNTER,
    time_budget: float = ALTCHA_TIME_BUDGET,
) -> dict:
    """Solve the same PBKDF2 altcha challenge used by the Backend service."""
    if not isinstance(challenge, dict) or not isinstance(challenge.get("parameters"), dict):
        raise UpstreamError("ctfile login challenge is invalid")
    parameters = challenge["parameters"]
    try:
        nonce = bytes.fromhex(str(parameters["nonce"]))
        salt = bytes.fromhex(str(parameters["salt"]))
        key_prefix = str(parameters["keyPrefix"]).lower()
        cost = int(parameters["cost"])
        key_length = int(parameters.get("keyLength") or 32)
    except (KeyError, TypeError, ValueError) as error:
        raise UpstreamError("ctfile login challenge is invalid") from error
    if not nonce or not salt or not key_prefix or cost <= 0 or key_length <= 0:
        raise UpstreamError("ctfile login challenge is invalid")
    probe_length = min(key_length, max(1, (len(key_prefix) + 1) // 2))
    started = time.time()
    for counter in range(max_counter):
        if counter and counter % 2000 == 0 and time.time() - started > time_budget:
            raise UpstreamError("ctfile login challenge timed out")
        message = nonce + counter.to_bytes(4, "big")
        if hashlib.pbkdf2_hmac("sha256", message, salt, cost, probe_length).hex().startswith(key_prefix):
            derived = hashlib.pbkdf2_hmac("sha256", message, salt, cost, key_length).hex()
            return {"counter": counter, "derivedKey": derived, "time": round((time.time() - started) * 1000)}
    raise UpstreamError("ctfile login challenge was not solved")


def build_altcha_token(challenge: dict) -> str:
    solution = solve_altcha(challenge)
    payload = {
        "challenge": {
            "parameters": challenge.get("parameters") or {},
            "signature": challenge.get("signature") or "",
        },
        "solution": solution,
    }
    return base64.b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8")).decode("ascii")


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


def merge_configs(base: FileConfig, layer: FileConfig) -> FileConfig:
    """Overlay a verified public manifest on the server's seed mapping."""
    files = dict(base.files)
    files.update(layer.files)
    return FileConfig(files=files, workspace_id=layer.workspace_id or base.workspace_id)


def _merged_mapping(base: FileConfig, manifest_file: Path | str | None) -> FileConfig:
    if not manifest_file:
        return base
    try:
        layer = load_config(manifest_file)
    except (OSError, ValueError, TypeError):
        return base
    return merge_configs(base, layer)


def _manifest_signature(manifest_file: Path | str | None):
    if not manifest_file:
        return None
    path = Path(manifest_file)
    try:
        status = path.stat()
        return (str(path.resolve()), status.st_mtime_ns, status.st_size)
    except OSError:
        return None


def _start_mapping_refresh(
    server: DownloadServer,
    base: FileConfig,
    manifest_file: Path | str | None,
    interval: int,
) -> None:
    if not manifest_file or interval <= 0:
        return
    path = Path(manifest_file)
    seen = _manifest_signature(path)

    def refresh() -> None:
        nonlocal seen
        while True:
            time.sleep(interval)
            signature = _manifest_signature(path)
            if signature == seen:
                continue
            seen = signature
            if signature is None:
                continue
            merged = _merged_mapping(base, path)
            if not merged.files:
                continue
            server.files = merged.files
            if merged.workspace_id:
                server.client.set_workspace(merged.workspace_id)
            print(json.dumps({"event": "mapping", "files": len(merged.files)}, ensure_ascii=False), flush=True)

    threading.Thread(target=refresh, name="ctfile-mapping-refresh", daemon=True).start()


def validate_metadata(entry: FileEntry, name: str, size: int) -> None:
    if entry.name and name and name != entry.name:
        raise UpstreamError("ctfile returned an unexpected name")
    if entry.size and size != entry.size:
        raise UpstreamError("ctfile returned an unexpected size")


class CookieStore:
    """Private cookie jar that follows Set-Cookie rotation from the v4 API."""

    def __init__(self, path: Path | str, allow_empty: bool = False):
        self.path = Path(path)
        self.allow_empty = allow_empty
        self._lock = threading.RLock()
        self._cookies: dict[str, str] = {}
        self.reload()

    def reload(self, allow_empty: bool | None = None) -> None:
        allow = self.allow_empty if allow_empty is None else allow_empty
        with self._lock:
            try:
                with self.path.open("r", encoding="utf-8") as handle:
                    raw = json.load(handle)
                if not isinstance(raw, dict):
                    raise ValueError("cookie file must be an object")
                cookies = {str(name): str(value) for name, value in raw.items() if isinstance(value, str) and value}
                if not cookies.get("ctfile_session"):
                    raise ValueError("cookie file has no ctfile_session")
            except (OSError, ValueError):
                if not allow:
                    raise
                cookies = {}
            self._cookies = cookies

    def has_session(self) -> bool:
        with self._lock:
            return bool(self._cookies.get("ctfile_session"))

    def replace(self, cookies: dict[str, str]) -> None:
        filtered = {str(name): str(value) for name, value in (cookies or {}).items() if isinstance(name, str) and isinstance(value, str) and value}
        if not filtered.get("ctfile_session"):
            raise ValueError("ctfile login did not return ctfile_session")
        with self._lock:
            self._cookies = filtered
            self._save()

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

    def __init__(
        self,
        cookies: CookieStore,
        workspace_id: int = 0,
        cache_seconds: int = CACHE_SECONDS,
        credentials: LoginCredentials | None = None,
    ):
        self.cookies = cookies
        self.workspace_id = int(workspace_id or 0)
        self.cache_seconds = cache_seconds
        self.credentials = credentials
        self._lock = threading.RLock()
        self._token = ""
        self._token_expires = 0.0
        self._login_blocked_until = 0.0
        self._logging_in = False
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

    def set_workspace(self, workspace_id: int) -> None:
        with self._lock:
            workspace_id = int(workspace_id or 0)
            if workspace_id and workspace_id != self.workspace_id:
                self.workspace_id = workspace_id
                self._cache.clear()

    def _can_auto_login(self) -> bool:
        return bool(self.credentials and self.credentials.email and self.credentials.password) and not self._logging_in and time.time() >= self._login_blocked_until

    def _login_flow(self, credentials: LoginCredentials) -> dict[str, str]:
        jar = CookieJar()
        opener = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(jar),
            urllib.request.HTTPSHandler(context=self._ssl),
        )
        challenge_request = urllib.request.Request(LOGIN_CAPTCHA_URL, headers=dict(LOGIN_HEADERS), method="GET")
        try:
            with opener.open(challenge_request, timeout=REQUEST_TIMEOUT) as response:
                challenge = json.loads(response.read(MAX_RESPONSE_BYTES))
        except urllib.error.HTTPError as error:
            raise UpstreamError("ctfile login challenge failed", error.code) from error
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
            raise UpstreamError("ctfile login challenge failed") from error
        token = build_altcha_token(challenge)
        payload = {
            "email": credentials.email,
            "password": credentials.password,
            "altcha_token": token,
            "ref": LOGIN_REF,
        }
        login_request = urllib.request.Request(
            LOGIN_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers=dict(LOGIN_HEADERS),
            method="POST",
        )
        try:
            with opener.open(login_request, timeout=REQUEST_TIMEOUT) as response:
                body = json.loads(response.read(MAX_RESPONSE_BYTES))
        except urllib.error.HTTPError as error:
            if error.code == 429:
                try:
                    retry_after = int(json.loads(error.read(MAX_RESPONSE_BYTES)).get("retry_after") or 0)
                except (ValueError, AttributeError, OSError):
                    retry_after = 0
                self._login_blocked_until = max(
                    self._login_blocked_until,
                    time.time() + max(LOGIN_COOLDOWN_SECONDS, retry_after),
                )
            raise UpstreamError("ctfile login rejected", error.code) from error
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
            raise UpstreamError("ctfile login failed") from error
        if not isinstance(body, dict) or body.get("code") != 200:
            raise UpstreamError("ctfile login rejected")
        cookies = {cookie.name: cookie.value for cookie in jar}
        if not cookies.get("ctfile_session"):
            raise UpstreamError("ctfile login did not return a session")
        return cookies

    def _login(self) -> None:
        if not self.credentials or not self.credentials.email or not self.credentials.password:
            raise UpstreamError("ctfile credentials are not configured")
        if time.time() < self._login_blocked_until:
            raise UpstreamError("ctfile login is cooling down")
        self._logging_in = True
        try:
            try:
                cookies = self._login_flow(self.credentials)
            except UpstreamError:
                self._login_blocked_until = max(self._login_blocked_until, time.time() + LOGIN_COOLDOWN_SECONDS)
                print(json.dumps({"event": "ctfile-login", "ok": False}), flush=True)
                raise
            try:
                self.cookies.replace(cookies)
            except ValueError as error:
                self._login_blocked_until = max(self._login_blocked_until, time.time() + LOGIN_COOLDOWN_SECONDS)
                print(json.dumps({"event": "ctfile-login", "ok": False}), flush=True)
                raise UpstreamError("ctfile login did not return a usable session") from error
            self._token = ""
            self._token_expires = 0.0
            print(json.dumps({"event": "ctfile-login", "ok": True}), flush=True)
        finally:
            self._logging_in = False

    @staticmethod
    def _auth_failure(error: UpstreamError) -> bool:
        return error.code in (401, 403)

    def _access_token(self, force: bool = False, allow_relogin: bool = True) -> str:
        with self._lock:
            now = time.time()
            if not force and self._token and now < self._token_expires - 60:
                return self._token
            if not self.cookies.has_session():
                if allow_relogin and self._can_auto_login():
                    self._login()
                else:
                    raise UpstreamError("ctfile session is missing", 401)
            data = None
            for attempt in range(2):
                try:
                    data = self._post("/v4/user/auth/refresh-token", {}, None)
                    break
                except UpstreamError as error:
                    if attempt == 0:
                        try:
                            self.cookies.reload(allow_empty=True)
                        except (OSError, ValueError):
                            pass
                        continue
                    if allow_relogin and self._can_auto_login() and self._auth_failure(error):
                        self._login()
                        data = self._post("/v4/user/auth/refresh-token", {}, None)
                        break
                    raise
            if not isinstance(data, dict):
                raise UpstreamError("ctfile did not return token data")
            token = data.get("token")
            if not isinstance(token, str) or not token:
                if allow_relogin and self._can_auto_login():
                    self._login()
                    data = self._post("/v4/user/auth/refresh-token", {}, None)
                    token = data.get("token") if isinstance(data, dict) else None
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
    credentials_file: Path | str = DEFAULT_CREDENTIALS_FILE,
    manifest_file: Path | str | None = DEFAULT_MANIFEST_FILE,
    refresh_seconds: int = MAPPING_REFRESH_SECONDS,
) -> DownloadServer:
    base = load_config(files_file)
    config = _merged_mapping(base, manifest_file)
    credentials = load_credentials(credentials_file)
    cookies = CookieStore(cookie_file, allow_empty=credentials is not None)
    client = CtfileClient(cookies, config.workspace_id, credentials=credentials)
    server = DownloadServer(("127.0.0.1", port), config.files, client)
    _start_mapping_refresh(server, base, manifest_file, refresh_seconds)
    return server


def main() -> None:
    port = int(os.environ.get("CTFILE_DL_PORT", DEFAULT_PORT))
    files_file = os.environ.get("CTFILE_DL_FILES", DEFAULT_FILES_FILE)
    cookie_file = os.environ.get("CTFILE_DL_COOKIES", DEFAULT_COOKIE_FILE)
    credentials_file = os.environ.get("CTFILE_DL_CREDENTIALS", DEFAULT_CREDENTIALS_FILE)
    manifest_file = os.environ.get("CTFILE_DL_MANIFEST", DEFAULT_MANIFEST_FILE)
    server = build_server(port, files_file, cookie_file, credentials_file, manifest_file)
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
