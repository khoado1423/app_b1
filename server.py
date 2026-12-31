"""
Zero-dependency local web server for Blankly.
Run: python server.py
"""

import argparse
import http.server
import mimetypes
import os
import socket
import socketserver
import webbrowser

# Ensure ES modules always serve with the proper MIME type on Windows
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def guess_type(self, path):
        clean = path.split("?", 1)[0].lower()
        if clean.endswith(".js") or clean.endswith(".mjs"):
            return "application/javascript; charset=utf-8"
        if clean.endswith(".css"):
            return "text/css; charset=utf-8"
        if clean.endswith(".json"):
            return "application/json; charset=utf-8"
        return super().guess_type(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


def find_available_port(preferred: int) -> int:
    for port in range(preferred, preferred + 20):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    return 0


def get_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"


def main():
    parser = argparse.ArgumentParser(description="Run Blankly English Practice web app locally.")
    parser.add_argument("--port", type=int, default=8000, help="Preferred port (default: 8000)")
    parser.add_argument("--lan", action="store_true", help="Bind on 0.0.0.0 so phones on the same Wi-Fi can open it")
    parser.add_argument("--no-browser", action="store_true", help="Do not open browser automatically")
    args = parser.parse_args()

    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    bind_host = "0.0.0.0" if args.lan else "127.0.0.1"
    port = find_available_port(args.port)

    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer((bind_host, port), QuietHandler) as httpd:
        url = f"http://127.0.0.1:{port}"
        print(f"Blankly dang chay tai: {url}")
        if args.lan:
            print(f"Mo tren dien thoai (cung Wi-Fi): http://{get_lan_ip()}:{port}")
        print("Nhan Ctrl+C de dung server.")
        if not args.no_browser:
            webbrowser.open(url)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nDa dung server.")


if __name__ == "__main__":
    main()
