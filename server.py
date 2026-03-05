#!/usr/bin/env python3
"""Minimal HTTP server for PAI touchscreen UI."""

import http.server
import subprocess
import json
import os

PORT = 3000
SERVE_DIR = os.path.dirname(os.path.abspath(__file__))


class PAIHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=SERVE_DIR, **kwargs)

    def do_POST(self):
        if self.path == "/shutdown":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(json.dumps({"status": "shutting down"}).encode())
            subprocess.Popen(["sudo", "shutdown", "now"])
        else:
            self.send_response(404)
            self.end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()

    def log_message(self, format, *args):
        pass


if __name__ == "__main__":
    os.chdir(SERVE_DIR)
    with http.server.HTTPServer(("", PORT), PAIHandler) as httpd:
        print(f"PAI UI server running on port {PORT}")
        httpd.serve_forever()
