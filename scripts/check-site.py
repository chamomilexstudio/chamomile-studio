#!/usr/bin/env python3
"""Read-only release check: local links, asset references, IDs and anchors."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import re

root = Path(__file__).resolve().parents[1]

class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids=set(); self.errors=[]; self.refs=[]; self.h1=0
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        if tag=='h1': self.h1+=1
        if 'id' in attrs:
            if attrs['id'] in self.ids: self.errors.append('duplicate id: '+attrs['id'])
            self.ids.add(attrs['id'])
        if tag=='img' and 'alt' not in attrs: self.errors.append('missing image alt')
        self.refs.extend(attrs[k] for k in ('href','src') if k in attrs)

pages={}
for path in root.rglob('*.html'):
    page=Page();page.feed(path.read_text(encoding='utf-8'));pages[path.resolve()]=page
errors=[]
for path,page in pages.items():
    errors.extend((path.relative_to(root),e) for e in page.errors)
    if page.h1!=1:errors.append((path.relative_to(root),f'{page.h1} headings of level 1'))
    for ref in page.refs:
        u=urlsplit(ref)
        if u.scheme or u.netloc:continue
        dest=(path.parent/unquote(u.path)).resolve() if u.path else path
        if not dest.exists(): errors.append((path.relative_to(root),ref+' missing'))
        elif u.fragment and dest in pages and u.fragment not in pages[dest].ids:
            errors.append((path.relative_to(root),ref+' fragment missing'))
for path in root.glob('*.css'):
    for url in re.findall(r'url\([\s\'"]*([^\s\'"\)]+)',path.read_text()):
        u=urlsplit(url)
        if not u.scheme and not (path.parent/unquote(u.path)).exists():errors.append((path.name,url+' missing'))
for error in errors:print(*error,sep=': ')
if errors:raise SystemExit(1)
print(f'{len(pages)} HTML pages; all local links, image alt attributes, IDs, anchors and CSS assets checked.')
