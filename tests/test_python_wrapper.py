import json
import pathlib
import sys
import unittest

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT / "python"))

import threads_user_posts_apify_mcp as mcp  # noqa: E402

SAMPLE_PATH = REPO_ROOT / "examples" / "live-sample-posts.json"


class TestThreadsUserPostsPythonMcp(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.sample_rows = json.loads(SAMPLE_PATH.read_text(encoding="utf-8"))

    def test_sample_dataset_shape(self) -> None:
        self.assertEqual(len(self.sample_rows), 5)
        self.assertEqual(self.sample_rows[0]["username"], "natgeo")
        self.assertEqual(self.sample_rows[0]["code"], "DhVXfW7IGS9")
        self.assertEqual(self.sample_rows[0]["record_type"], "post")

    def test_initialize_and_tools_list(self) -> None:
        init = mcp.handle_rpc_message({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
        self.assertEqual(init["result"]["serverInfo"]["name"], mcp.SERVER_NAME)
        listed = mcp.handle_rpc_message({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
        names = [t["name"] for t in listed["result"]["tools"]]
        self.assertEqual(
            names,
            [
                "get_threads_posts",
                "get_threads_profiles",
                "get_threads_replies",
                "get_threads_reposts",
                "summarize_threads_account",
            ],
        )

    def test_payload_validation(self) -> None:
        payload = mcp.build_threads_payload(
            "posts",
            {"usernames": ["natgeo"], "maxResults": 10, "postedAfter": "2026-12-01", "postedBefore": "2026-12-25"},
        )
        self.assertEqual(payload["mode"], "posts")
        self.assertEqual(payload["usernames"], ["natgeo"])
        self.assertEqual(payload["postedAfter"], "2026-12-01")
        with self.assertRaises(ValueError):
            mcp.build_threads_payload("posts", {"usernames": ["natgeo"], "postedAfter": "2026-12-25", "postedBefore": "2026-12-01"})
        with self.assertRaises(ValueError):
            mcp.build_threads_payload("profiles", {"usernames": []})
        with self.assertRaises(ValueError):
            mcp.build_threads_payload("post_replies", {"postUrls": []})

    def test_summarize_and_profiles_tool_calls(self) -> None:
        calls = []

        def fake_post(url: str, headers: dict[str, str], body: bytes) -> tuple[int, str]:
            calls.append((url, headers, json.loads(body.decode("utf-8"))))
            return 200, json.dumps(self.sample_rows)

        resp = mcp.handle_rpc_message(
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {
                    "name": "summarize_threads_account",
                    "arguments": {"usernames": ["natgeo"], "maxTotalChargeUsd": 0.2},
                },
            },
            token="test-token",
            http_post=fake_post,
        )
        self.assertFalse(resp["result"]["isError"])
        data = resp["result"]["structuredContent"]
        self.assertEqual(data["totalPosts"], 5)
        self.assertEqual(data["totalLikes"], 20481)
        self.assertEqual(data["topPosts"][0]["code"], "DhQigAxiezN")
        self.assertIn("maxTotalChargeUsd=0.2", calls[0][0])

        prof = mcp.handle_tool_call("get_threads_profiles", {"usernames": ["natgeo"]}, token="test-token", http_post=fake_post)
        self.assertEqual(prof["query"]["mode"], "profiles")

    def test_manifests_and_hygiene(self) -> None:
        server_json = json.loads((REPO_ROOT / "server.json").read_text(encoding="utf-8"))
        self.assertEqual(server_json["name"], "io.github.benthepythondev00/threads-user-posts-scraper")
        self.assertEqual(server_json["websiteUrl"], mcp.ACTOR_URL)
        schema = json.loads((REPO_ROOT / "schema.jsonld").read_text(encoding="utf-8"))
        self.assertEqual(schema["@context"], "https://schema.org")
        self.assertEqual(schema["@graph"][0]["@type"], "SoftwareSourceCode")
        glama = json.loads((REPO_ROOT / "glama.json").read_text(encoding="utf-8"))
        self.assertIn("benthepythondev00", glama["maintainers"])


if __name__ == "__main__":
    unittest.main()
