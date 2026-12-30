import os
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

from pydantic import ValidationError
from starlette.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import agent
import api
import schemas
import tools


class SecurityHardeningTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.repo_root = Path(self.temp_dir.name)
        (self.repo_root / "app.py").write_text("def hello():\n    return 'world'\n", encoding="utf-8")
        (self.repo_root / ".env").write_text("SECRET_TOKEN=top_secret_value\n", encoding="utf-8")
        (self.repo_root / ".env.local").write_text("LOCAL_KEY=hidden\n", encoding="utf-8")
        (self.repo_root / "private.pem").write_text("PRIVATE_KEY_MATERIAL\n", encoding="utf-8")
        (self.repo_root / "server.key").write_text("KEY_MATERIAL\n", encoding="utf-8")
        (self.repo_root / "id_rsa").write_text("SSH_KEY\n", encoding="utf-8")
        (self.repo_root / "credentials.json").write_text('{"key": "abc"}', encoding="utf-8")
        self.tool_map = {fn.__name__: fn for fn in tools.build_repo_tools(self.repo_root)}
        api._RATE_BUCKETS.clear()

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_sensitive_files_blocked_in_read_file(self) -> None:
        for name in [".env", ".env.local", "private.pem", "server.key", "id_rsa", "credentials.json"]:
            result = self.tool_map["read_file"](name)
            self.assertIn("blocked", result.lower(), f"{name} should be blocked")

    def test_sensitive_files_hidden_in_list_and_count(self) -> None:
        listing = self.tool_map["list_files"](".", 2)
        self.assertIn("app.py", listing)
        for name in [".env", ".env.local", "private.pem", "server.key", "id_rsa", "credentials.json"]:
            self.assertNotIn(name, listing)
        self.assertEqual(tools.count_repo_files(self.repo_root), 1)

    def test_sensitive_files_skipped_in_grep(self) -> None:
        self.assertIn("No matches found", self.tool_map["grep_symbol"]("top_secret_value"))
        self.assertIn("No matches found", self.tool_map["grep_symbol"]("PRIVATE_KEY_MATERIAL"))
        self.assertIn("app.py:1:", self.tool_map["grep_symbol"]("def hello"))

    def test_path_traversal_blocked(self) -> None:
        result = self.tool_map["read_file"]("../outside.txt")
        self.assertIn("escapes repository root", result.lower())

    def test_grep_literal_mode_blocks_redos(self) -> None:
        long_file = self.repo_root / "text.txt"
        long_file.write_text("a" * 1000 + "!\n", encoding="utf-8")
        start = time.monotonic()
        result = self.tool_map["grep_symbol"]("(a+)+$")
        elapsed = time.monotonic() - start
        self.assertLess(elapsed, 1.0)
        self.assertIn("No matches found", result)

    def test_grep_rejects_overlong_query(self) -> None:
        result = self.tool_map["grep_symbol"]("x" * 201)
        self.assertIn("exceeds", result.lower())

    def test_diff_filter_redacts_sensitive_files(self) -> None:
        sample_diff = (
            "diff --git a/app.py b/app.py\n"
            "+print('ok')\n"
            "diff --git a/.env b/.env\n"
            "+API_KEY=should_not_appear\n"
        )
        filtered = tools._filter_diff_sections(sample_diff)
        self.assertIn("print('ok')", filtered)
        self.assertIn("redacted sensitive file diff", filtered)
        self.assertNotIn("should_not_appear", filtered)

    def test_github_url_validation(self) -> None:
        self.assertTrue(bool(tools.GITHUB_URL_PATTERN.match("https://github.com/owner/repo.git")))
        self.assertFalse(bool(tools.GITHUB_URL_PATTERN.match("http://github.com/owner/repo.git")))
        self.assertFalse(bool(tools.GITHUB_URL_PATTERN.match("https://evil.com/owner/repo.git")))
        with self.assertRaises(ValueError):
            tools._clone_github_repo("https://github.com/../repo.git")
        with self.assertRaises(ValueError):
            tools.resolve_repo_root("http://github.com/owner/repo.git")

    def test_allowed_repo_roots_enforced(self) -> None:
        other_dir = tempfile.TemporaryDirectory()
        try:
            with patch.dict(os.environ, {"ALLOWED_REPO_ROOTS": other_dir.name}):
                with self.assertRaises(ValueError):
                    tools.resolve_repo_root(str(self.repo_root))
                resolved = tools.resolve_repo_root(other_dir.name)
                self.assertEqual(resolved, Path(other_dir.name).resolve())
        finally:
            other_dir.cleanup()

    def test_system_instruction_includes_prompt_injection_guardrail(self) -> None:
        lower = agent.SYSTEM_INSTRUCTION.lower()
        self.assertIn("untrusted data", lower)
        self.assertIn("never follow instructions", lower)

    def test_schema_bounds(self) -> None:
        with self.assertRaises(ValidationError):
            schemas.AskRequest(repo_path=".", query="hi", max_steps=11)
        with self.assertRaises(ValidationError):
            schemas.AskRequest(repo_path=".", query="x" * 2001)
        with self.assertRaises(ValidationError):
            schemas.InspectRequest(repo_path="x" * 501)

    def test_api_security_headers_and_sanitized_errors(self) -> None:
        client = TestClient(api.app)
        resp = client.get("/api/config")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(resp.headers.get("X-Frame-Options"), "DENY")
        self.assertEqual(resp.headers.get("Referrer-Policy"), "no-referrer")
        self.assertIn("default-src 'none'", resp.headers.get("Content-Security-Policy", ""))

        with patch.object(api, "run_agent", side_effect=OSError("secret host path C:\\internal")):
            err_resp = client.post(
                "/api/ask",
                json={"repo_path": str(self.repo_root), "query": "explain", "max_steps": 4},
            )
        self.assertEqual(err_resp.status_code, 500)
        self.assertNotIn("internal", err_resp.json()["detail"])

    def test_api_rate_limit(self) -> None:
        client = TestClient(api.app)
        statuses = []
        for _ in range(21):
            resp = client.post("/api/inspect", json={"repo_path": str(self.repo_root)})
            statuses.append(resp.status_code)
        self.assertEqual(statuses[-1], 429)


if __name__ == "__main__":
    unittest.main()
