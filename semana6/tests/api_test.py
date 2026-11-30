#!/usr/bin/env python3
"""Public HTTP checks against an isolated Development instance; no external packages."""
import http.cookiejar
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
import unittest
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
DEMO = {"username": "estudiante", "password": "Aprende-Web-6!"}


class AuthTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        build = subprocess.run(
            ["dotnet", "build", "backend/Semana6.Api.csproj", "--nologo"],
            cwd=ROOT, check=False, capture_output=True, text=True)
        if build.returncode:
            raise RuntimeError(build.stdout + build.stderr)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        cls.base = f"http://127.0.0.1:{port}"
        cls.log = tempfile.TemporaryFile(mode="w+")
        env = dict(os.environ, ASPNETCORE_ENVIRONMENT="Development",
                   ASPNETCORE_URLS=cls.base, Session__LifetimeSeconds="3",
                   DOTNET_NOLOGO="1")
        cls.server = subprocess.Popen(
            ["dotnet", "backend/bin/Debug/net10.0/Semana6.Api.dll"],
            cwd=ROOT, env=env, stdout=cls.log, stderr=cls.log)
        cls.addClassCleanup(cls.stop_server)
        for _ in range(100):
            try:
                with urllib.request.urlopen(cls.base + "/api/health", timeout=1) as r:
                    if r.status == 200:
                        return
            except (OSError, urllib.error.URLError):
                if cls.server.poll() is not None:
                    break
                time.sleep(0.1)
        cls.log.seek(0)
        raise RuntimeError("Backend did not start: " + cls.log.read())

    @classmethod
    def stop_server(cls):
        cls.server.terminate()
        try:
            cls.server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            cls.server.kill()
            cls.server.wait(timeout=5)
        cls.log.close()

    def setUp(self):
        self.jar = http.cookiejar.CookieJar()
        self.client = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(self.jar))

    def request(self, path, method="GET", data=None, token=None, client=None):
        headers = {}
        if data is not None:
            headers["Content-Type"] = "application/json"
        if token:
            headers["X-XSRF-TOKEN"] = token
        raw = json.dumps(data).encode() if data is not None else None
        req = urllib.request.Request(self.base + path, raw, headers, method=method)
        try:
            response = (client or self.client).open(req, timeout=5)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            body = response.read().decode()
            return response.status, json.loads(body) if body else None, response.headers

    def csrf(self):
        status, body, _ = self.request("/api/auth/csrf")
        self.assertEqual(status, 200)
        self.assertIsInstance(body["token"], str)
        return body["token"]

    def login(self):
        status, body, headers = self.request(
            "/api/auth/login", "POST", DEMO, self.csrf())
        self.assertEqual(status, 200, body)
        self.assertEqual(body["username"], DEMO["username"])
        self.assertIn("expiresAt", body)
        return headers

    def session_cookie(self):
        return next(c for c in self.jar if c.name == "Semana6.Session")

    def test_login_and_backend_session(self):
        self.login()
        self.assertEqual(self.request("/api/auth/session")[0], 200)
        status, body, _ = self.request("/api/private")
        self.assertEqual(status, 200)
        self.assertEqual(body["username"], DEMO["username"])

    def test_unauthenticated_and_fake_username_are_rejected(self):
        for path in ("/api/auth/session", "/api/private"):
            self.assertEqual(self.request(path)[0], 401)
        fake = urllib.request.build_opener()
        req = urllib.request.Request(
            self.base + "/api/private", headers={"Cookie": "Semana6.Username=estudiante"})
        with self.assertRaises(urllib.error.HTTPError) as caught:
            fake.open(req)
        self.assertEqual(caught.exception.code, 401)
        caught.exception.close()

    def test_invalid_credentials_then_retry(self):
        token = self.csrf()
        status, body, _ = self.request(
            "/api/auth/login", "POST", {**DEMO, "password": "incorrecta"}, token)
        self.assertEqual(status, 401)
        self.assertEqual(body["message"], "Usuario o contraseña incorrectos.")
        self.assertFalse(any(c.name == "Semana6.Session" for c in self.jar))
        self.assertEqual(self.request("/api/private")[0], 401)
        self.login()

    def test_bad_input_does_not_create_session(self):
        token = self.csrf()
        for data in ({}, {"username": "", "password": ""},
                     {"username": "x" * 81, "password": "a"},
                     {"username": "estudiante", "password": "x" * 129}):
            self.assertEqual(self.request("/api/auth/login", "POST", data, token)[0], 400)
            self.assertEqual(self.request("/api/auth/session")[0], 401)
            self.assertFalse(any(c.name == "Semana6.Session" for c in self.jar))

    def test_malformed_json_is_400_and_preserves_session(self):
        self.login()
        old_cookie = self.session_cookie().value
        token = self.csrf()
        req = urllib.request.Request(
            self.base + "/api/auth/login", b"{not-json",
            {"Content-Type": "application/json", "X-XSRF-TOKEN": token},
            method="POST")
        try:
            response = self.client.open(req, timeout=5)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            self.assertEqual(response.status, 400)
            self.assertEqual(json.loads(response.read().decode()),
                             {"message": "Los datos de la solicitud no son válidos."})
        self.assertEqual(self.session_cookie().value, old_cookie)
        self.assertEqual(self.request("/api/auth/session")[0], 200)
        self.assertEqual(self.request("/api/private")[0], 200)

    def test_tampered_session_ticket_is_rejected(self):
        client = urllib.request.build_opener()
        req = urllib.request.Request(
            self.base + "/api/private", headers={"Cookie": "Semana6.Session=forged"})
        with self.assertRaises(urllib.error.HTTPError) as caught:
            client.open(req)
        self.assertEqual(caught.exception.code, 401)
        caught.exception.close()

    def test_csrf_required_and_failure_preserves_session(self):
        self.assertEqual(self.request("/api/auth/login", "POST", DEMO)[0], 403)
        self.login()
        self.assertEqual(self.request("/api/auth/logout", "POST", {})[0], 403)
        self.assertEqual(self.request("/api/auth/session")[0], 200)
        self.assertEqual(self.request("/api/auth/logout", "POST", {}, "forged")[0], 403)
        self.assertEqual(self.request("/api/auth/session")[0], 200)

    def test_cookie_policies(self):
        headers = self.login()
        cookies = headers.get_all("Set-Cookie")
        auth = next(c for c in cookies if c.startswith("Semana6.Session="))
        self.assertIn("httponly", auth.lower())
        self.assertIn("samesite=lax", auth.lower())
        self.assertIn("path=/", auth.lower())
        self.assertNotIn("secure", auth.lower())  # Development HTTP only.
        name = next(c for c in self.jar if c.name == "Semana6.Username")
        self.assertEqual(name.value, DEMO["username"])
        self.assertFalse(name.has_nonstandard_attr("HttpOnly"))

    def test_rotation_revokes_previous_cookie(self):
        self.login()
        old = self.session_cookie().value
        self.login()
        self.assertNotEqual(self.session_cookie().value, old)
        replay = urllib.request.build_opener()
        req = urllib.request.Request(self.base + "/api/auth/session",
                                     headers={"Cookie": "Semana6.Session=" + old})
        with self.assertRaises(urllib.error.HTTPError) as caught:
            replay.open(req)
        self.assertEqual(caught.exception.code, 401)
        caught.exception.close()
        self.assertEqual(self.request("/api/auth/session")[0], 200)

    def test_logout_clears_and_revokes_session(self):
        self.login()
        old = self.session_cookie().value
        self.assertEqual(self.request("/api/auth/logout", "POST", {}, self.csrf())[0], 200)
        self.assertFalse(any(c.name.startswith("Semana6.") for c in self.jar))
        self.assertEqual(self.request("/api/private")[0], 401)
        replay = urllib.request.build_opener()
        req = urllib.request.Request(self.base + "/api/private",
                                     headers={"Cookie": "Semana6.Session=" + old})
        with self.assertRaises(urllib.error.HTTPError) as caught:
            replay.open(req)
        self.assertEqual(caught.exception.code, 401)
        caught.exception.close()

    def test_session_expires(self):
        self.login()
        time.sleep(3.2)
        self.assertEqual(self.request("/api/auth/session")[0], 401)
        self.assertEqual(self.request("/api/private")[0], 401)

    def test_wrong_methods_do_not_change_session(self):
        self.assertEqual(self.request("/api/auth/login")[0], 405)
        self.login()
        self.assertEqual(self.request("/api/auth/logout")[0], 405)
        self.assertEqual(self.request("/api/auth/session")[0], 200)

    def test_z_rate_limit_and_retry_hint(self):
        token = self.csrf()
        statuses = []
        headers = None
        for _ in range(35):
            status, _, headers = self.request(
                "/api/auth/login", "POST", {**DEMO, "password": "incorrecta"}, token)
            statuses.append(status)
            if status == 429:
                break
        self.assertIn(429, statuses)
        self.assertIsNotNone(headers.get("Retry-After"))
        self.assertEqual(self.request("/api/auth/session")[0], 401)


if __name__ == "__main__":
    unittest.main(verbosity=2)
