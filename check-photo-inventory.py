#!/usr/bin/env python3
"""Release gate for public photographic assets. Run from any directory."""
import json
import sys
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent
inventory = json.loads((ROOT / "photo-inventory.json").read_text())
class Media(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = set()
    def handle_starttag(self, tag, attrs):
        if tag in ("img", "source"):
            src = dict(attrs).get("src", "")
            if src.startswith("assets/"):
                self.paths.add(src)
errors = []
for page, expected in inventory["pages"].items():
    parser = Media()
    parser.feed((ROOT / page).read_text())
    for src in set(expected) - parser.paths:
        errors.append(f"{page}: baseline media removed: {src}")
    for src in parser.paths:
        if not (ROOT / unquote(src)).is_file():
            errors.append(f"{page}: missing file: {src}")
for item in inventory["unresolved"]:
    errors.append(f"Unresolved original: {item['id']} — {item['status']}")
if errors:
    print("\n".join(errors))
    sys.exit(1)
print("Photo inventory verified.")
