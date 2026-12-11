#!/usr/bin/env python3
"""Serve the site locally for previews, including on a phone on the same Wi-Fi.

    python3 scripts/serve-preview.py          # then open http://localhost:8000/
    python3 scripts/serve-preview.py 8080     # another port

Python's built-in server cannot answer range requests, and Safari will not play
audio or video without them, so this small server adds that. Local use only.
"""
import http.server
import os
import re
import socket
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        path = self.translate_path(self.path)
        header = self.headers.get('Range')
        if not header or not os.path.isfile(path):
            return super().send_head()
        size = os.path.getsize(path)
        match = re.match(r'bytes=(\d*)-(\d*)', header)
        start = int(match.group(1) or 0)
        end = min(int(match.group(2)) if match.group(2) else size - 1, size - 1)
        handle = open(path, 'rb')
        handle.seek(start)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(end - start + 1))
        self.end_headers()
        self.remaining = end - start + 1
        return handle

    def copyfile(self, source, destination):
        remaining = getattr(self, 'remaining', None)
        if remaining is None:
            return super().copyfile(source, destination)
        while remaining > 0:
            chunk = source.read(min(65536, remaining))
            if not chunk:
                break
            destination.write(chunk)
            remaining -= len(chunk)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    try:
        lan = socket.gethostbyname(socket.gethostname())
    except OSError:
        lan = 'your-mac.local'
    print(f'Preview: http://localhost:{port}/   (phone on the same Wi-Fi: http://{lan}:{port}/)')
    http.server.ThreadingHTTPServer(('', port), Handler).serve_forever()
