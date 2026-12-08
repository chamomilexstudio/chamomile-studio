#!/usr/bin/env python3
"""One-time download of the site's fonts so pages stop loading them from Google.

Run from the repository: python3 scripts/fetch-fonts.py
Writes assets/fonts/*.woff2 and fonts.css. Keeps the Latin and Cyrillic
subsets only; Chinese and Japanese characters fall back to system fonts.
Delete this script afterwards if you like; the fonts and fonts.css are what matter.
"""
from pathlib import Path
import re, urllib.request

FAMILIES = ('https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;1,400'
            '&family=IBM+Plex+Mono:wght@400;500&family=Shippori+Mincho:wght@400;500;600&display=swap')
KEEP = {'latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'}
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'

root = Path(__file__).resolve().parents[1]
out = root / 'assets' / 'fonts'
out.mkdir(parents=True, exist_ok=True)

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30).read()

css = get(FAMILIES).decode()
blocks = re.findall(r'/\* ([\w-]+) \*/\s*(@font-face \{.*?\})', css, re.S)
saved, result = {}, ['/* Self-hosted fonts (SIL Open Font License). Made by scripts/fetch-fonts.py. */']
for subset, block in blocks:
    if subset not in KEEP:
        continue
    family = re.search(r"font-family: '([^']+)'", block).group(1)
    style = re.search(r'font-style: (\w+)', block).group(1)
    url = re.search(r'url\((https://[^)]+\.woff2)\)', block).group(1)
    if url not in saved:  # variable fonts reuse one file for several weights
        name = f"{family.lower().replace(' ', '-')}-{style}-{subset}-{len(saved)}.woff2"
        (out / name).write_bytes(get(url))
        saved[url] = name
    result.append(block.replace(url, 'assets/fonts/' + saved[url]))

for family in ('EB Garamond', 'IBM Plex Mono', 'Shippori Mincho'):
    if not any(f"'{family}'" in r for r in result):
        print(f'Warning: no Latin files found for {family}; it will fall back to a system font.')
(root / 'fonts.css').write_text('\n'.join(result) + '\n')
print(f'{len(saved)} font files in assets/fonts, {len(result) - 1} rules in fonts.css')
