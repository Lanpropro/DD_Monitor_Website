"""Add the /dl/ reverse proxy to the existing ddmonitor Nginx site, idempotently."""
from pathlib import Path
import shutil

CONFIG = Path("/etc/nginx/sites-available/ddmonitor")
MARKER = "location ^~ /dl/"
ANCHOR = "    root /var/www/ddmonitor/current;\n    index index.html;\n"
BLOCK = """    location ^~ /dl/ {
        proxy_pass http://127.0.0.1:18080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_redirect off;
    }
"""

text = CONFIG.read_text(encoding="utf-8")
if MARKER in text:
    print("already configured")
    raise SystemExit(0)
if ANCHOR not in text:
    raise SystemExit("Nginx anchor not found")
shutil.copy2(CONFIG, CONFIG.with_name(CONFIG.name + ".ctfile-bak"))
CONFIG.write_text(text.replace(ANCHOR, ANCHOR + BLOCK, 1), encoding="utf-8")
print("updated", CONFIG)
