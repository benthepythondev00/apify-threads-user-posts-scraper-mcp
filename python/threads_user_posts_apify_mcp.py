#!/usr/bin/env python3
"""Zero-dependency MIT-licensed Python MCP stdio server for Threads Scraper on Apify.

Actor URL: https://apify.com/benthepythondev/threads-user-posts-scraper
Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/threads-user-posts-scraper
Endpoint: POST https://api.apify.com/v2/acts/benthepythondev~threads-user-posts-scraper/run-sync-get-dataset-items
"""
from __future__ import annotations

import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable

SERVER_NAME = "apify-threads-user-posts-scraper-mcp"
SERVER_VERSION = "1.0.0"
PROTOCOL_VERSION = "2025-06-18"
ACTOR_SLUG = "benthepythondev~threads-user-posts-scraper"
ACTOR_URL = "https://apify.com/benthepythondev/threads-user-posts-scraper"
HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/threads-user-posts-scraper"
APIFY_SYNC_URL = f"https://api.apify.com/v2/acts/{ACTOR_SLUG}/run-sync-get-dataset-items"

MAX_TARGETS = 500
MAX_RESULTS = 100000
SORT_MODES = ("top", "recent")
ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

TOOL_ANNOTATIONS = {
    "readOnlyHint": True,
    "destructiveHint": False,
    "idempotentHint": True,
    "openWorldHint": True,
}

USERNAMES_PROP: dict[str, Any] = {
    "type": "array",
    "items": {"type": "string"},
    "minItems": 1,
    "maxItems": MAX_TARGETS,
    "default": ["natgeo"],
    "description": "Public Threads usernames, @handles, or threads.com/@... profile URLs (up to 500).",
}
POST_URLS_PROP: dict[str, Any] = {
    "type": "array",
    "items": {"type": "string"},
    "maxItems": MAX_TARGETS,
    "default": [],
    "description": "Threads post URLs (up to 500).",
}
MAX_RESULTS_PROP: dict[str, Any] = {"type": "integer", "minimum": 1, "maximum": MAX_RESULTS, "default": 20}
POSTED_AFTER_PROP: dict[str, Any] = {"type": "string", "description": "Optional UTC start date (YYYY-MM-DD)."}
POSTED_BEFORE_PROP: dict[str, Any] = {"type": "string", "description": "Optional UTC end date (YYYY-MM-DD)."}
MAX_CHARGE_PROP: dict[str, Any] = {"type": "number", "minimum": 0.01, "maximum": 100}

TOOLS = [
    {
        "name": "get_threads_posts",
        "title": "Get Meta Threads User Posts or Exact Post URLs",
        "description": "Fetch public Threads posts for @usernames or exact postUrls with optional UTC date windows via Apify.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "usernames": USERNAMES_PROP,
                "postUrls": POST_URLS_PROP,
                "maxResults": MAX_RESULTS_PROP,
                "postedAfter": POSTED_AFTER_PROP,
                "postedBefore": POSTED_BEFORE_PROP,
                "maxTotalChargeUsd": MAX_CHARGE_PROP,
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "get_threads_profiles",
        "title": "Get Meta Threads Profile Metrics & Engagement Rate",
        "description": "Fetch public Threads profile metadata (followers, biography, bio_links, engagement_rate, 1 row per account).",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {"usernames": USERNAMES_PROP, "maxTotalChargeUsd": MAX_CHARGE_PROP},
            "additionalProperties": False,
        },
    },
    {
        "name": "get_threads_replies",
        "title": "Get Meta Threads Account Replies or Post Reply Threads",
        "description": "Fetch replies written by Threads accounts (usernames) or reply threads under specific postUrls.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "usernames": {**USERNAMES_PROP, "default": []},
                "postUrls": POST_URLS_PROP,
                "maxResults": MAX_RESULTS_PROP,
                "postedAfter": POSTED_AFTER_PROP,
                "postedBefore": POSTED_BEFORE_PROP,
                "sort": {"type": "string", "enum": list(SORT_MODES), "default": "top"},
                "includeNestedReplies": {"type": "boolean", "default": False},
                "maxTotalChargeUsd": MAX_CHARGE_PROP,
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "get_threads_reposts",
        "title": "Get Meta Threads Account Reposts",
        "description": "Fetch reposts published by Threads accounts with reposted_by and reposted_at metadata.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "usernames": USERNAMES_PROP,
                "maxResults": MAX_RESULTS_PROP,
                "postedAfter": POSTED_AFTER_PROP,
                "postedBefore": POSTED_BEFORE_PROP,
                "maxTotalChargeUsd": MAX_CHARGE_PROP,
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "summarize_threads_account",
        "title": "Summarize Meta Threads Account Engagement & Top Posts",
        "description": "Aggregate per-account Threads post counts, likes, replies, reposts, quotes, shares, media counts, and top posts.",
        "annotations": TOOL_ANNOTATIONS,
        "inputSchema": {
            "type": "object",
            "properties": {
                "usernames": USERNAMES_PROP,
                "maxResults": MAX_RESULTS_PROP,
                "postedAfter": POSTED_AFTER_PROP,
                "postedBefore": POSTED_BEFORE_PROP,
                "maxTotalChargeUsd": MAX_CHARGE_PROP,
            },
            "additionalProperties": False,
        },
    },
]


def _clamp_int(value: Any, min_val: int, max_val: int, fallback: int) -> int:
    if value is None or value == "":
        return fallback
    if isinstance(value, bool):
        raise ValueError(f"Expected integer, got boolean {value!r}")
    iv = int(value)
    if iv < min_val or iv > max_val:
        raise ValueError(f"Value {iv} out of range [{min_val}, {max_val}]")
    return iv


def _clean_string_list(raw: Any, field_name: str, fallback: list[str] | None = None) -> list[str]:
    items = (fallback if fallback is not None else []) if raw is None else raw
    if not isinstance(items, list):
        raise ValueError(f"{field_name} must be a list of strings")
    if len(items) > MAX_TARGETS:
        raise ValueError(f"{field_name} supports at most {MAX_TARGETS} entries per call")
    return [str(v).strip() for v in items if str(v).strip()]


def _validate_iso_date(value: Any, field_name: str) -> str | None:
    if value is None or value == "":
        return None
    text = str(value).strip()
    if not ISO_DATE_RE.match(text):
        raise ValueError(f"{field_name} must use YYYY-MM-DD format, got {value!r}")
    return text


def build_threads_payload(mode: str, args: dict[str, Any] | None = None) -> dict[str, Any]:
    args = args or {}
    usernames = _clean_string_list(args.get("usernames"), "usernames", [] if mode == "post_replies" else ["natgeo"])
    post_urls = _clean_string_list(args.get("postUrls"), "postUrls", [])
    posted_after = _validate_iso_date(args.get("postedAfter"), "postedAfter")
    posted_before = _validate_iso_date(args.get("postedBefore"), "postedBefore")
    if posted_after and posted_before and posted_after > posted_before:
        raise ValueError(f"postedAfter ({posted_after}) cannot be later than postedBefore ({posted_before})")

    if mode == "profiles":
        if not usernames:
            raise ValueError("usernames must contain at least one Threads username or profile URL")
        return {"mode": "profiles", "usernames": usernames}

    if mode == "post_replies":
        if not post_urls:
            raise ValueError("postUrls must contain at least one Threads post URL for post_replies")
        sort = str(args.get("sort") or "top").strip().lower() or "top"
        if sort not in SORT_MODES:
            raise ValueError(f"sort must be one of: {', '.join(SORT_MODES)}")
        return {
            "mode": "post_replies",
            "postUrls": post_urls,
            "maxResults": _clamp_int(args.get("maxResults"), 1, MAX_RESULTS, 20),
            "sort": sort,
            "includeNestedReplies": bool(args.get("includeNestedReplies", False)),
        }

    if mode == "posts":
        if not post_urls and not usernames:
            raise ValueError("Provide at least one username in usernames or one post link in postUrls")
        payload: dict[str, Any] = {
            "mode": "posts",
            "usernames": [] if post_urls else usernames,
            "postUrls": post_urls,
            "maxResults": _clamp_int(args.get("maxResults"), 1, MAX_RESULTS, 20),
        }
        if posted_after:
            payload["postedAfter"] = posted_after
        if posted_before:
            payload["postedBefore"] = posted_before
        return payload

    if mode in ("replies", "reposts"):
        if not usernames:
            raise ValueError(f"usernames must contain at least one Threads username for {mode}")
        payload = {
            "mode": mode,
            "usernames": usernames,
            "maxResults": _clamp_int(args.get("maxResults"), 1, MAX_RESULTS, 20),
        }
        if posted_after:
            payload["postedAfter"] = posted_after
        if posted_before:
            payload["postedBefore"] = posted_before
        return payload

    raise ValueError(f"Unsupported mode: {mode}")


def build_apify_url(max_total_charge_usd: Any = None) -> str:
    params = {"clean": "true", "format": "json"}
    if max_total_charge_usd is not None and max_total_charge_usd != "":
        cap = float(max_total_charge_usd)
        if cap < 0.01 or cap > 100:
            raise ValueError("maxTotalChargeUsd must be between 0.01 and 100")
        params["maxTotalChargeUsd"] = str(cap)
    return f"{APIFY_SYNC_URL}?{urllib.parse.urlencode(params)}"


def call_apify_actor(
    payload: dict[str, Any],
    *,
    token: str | None = None,
    max_total_charge_usd: Any = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> list[dict[str, Any]]:
    tok = (token if token is not None else os.environ.get("APIFY_TOKEN", "")).strip()
    if not tok:
        raise RuntimeError(
            "APIFY_TOKEN environment variable is required. Get a token at https://console.apify.com/settings/integrations"
        )
    url = build_apify_url(max_total_charge_usd)
    headers = {"Authorization": f"Bearer {tok}", "Content-Type": "application/json", "Accept": "application/json"}
    body = json.dumps(payload).encode("utf-8")
    if http_post is not None:
        status, text = http_post(url, headers, body)
    else:
        req = urllib.request.Request(url, data=body, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=180) as resp:
                status, text = resp.status, resp.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            status, text = exc.code, exc.read().decode("utf-8", errors="replace")
    if status < 200 or status >= 300:
        raise RuntimeError(f"Apify API error HTTP {status}: {text[:300]}")
    parsed = json.loads(text)
    if not isinstance(parsed, list):
        raise RuntimeError("Unexpected Apify dataset response: expected JSON array")
    return [row for row in parsed if isinstance(row, dict) and (row.get("id") or row.get("url") or row.get("username"))]


def summarize_accounts(rows: list[dict[str, Any]], query: dict[str, Any] | None = None) -> dict[str, Any]:
    by_account: dict[str, dict[str, Any]] = {}
    total_likes = total_replies = total_reposts = total_quotes = total_shares = 0
    media_posts = attachment_posts = 0
    newest_posted_at: str | None = None
    oldest_posted_at: str | None = None

    for row in rows:
        username = str(row.get("username") or "unknown").strip() or "unknown"
        if username not in by_account:
            by_account[username] = {
                "username": username,
                "full_name": row.get("full_name"),
                "author_id": row.get("author_id"),
                "is_verified": row.get("is_verified"),
                "postCount": 0,
                "totalLikes": 0,
                "totalReplies": 0,
                "totalReposts": 0,
                "totalQuotes": 0,
                "totalShares": 0,
                "mediaPosts": 0,
                "attachmentPosts": 0,
                "newestPostedAt": None,
                "oldestPostedAt": None,
            }
        b = by_account[username]
        likes = int(row.get("likes") or 0)
        replies = int(row.get("replies") or 0)
        reposts = int(row.get("reposts") or 0)
        quotes = int(row.get("quotes") or 0)
        shares = int(row.get("shares") or 0)
        has_media = bool(row.get("image_urls")) or bool(row.get("video_urls"))
        has_attachment = bool(row.get("attachment_text"))

        b["postCount"] += 1
        b["totalLikes"] += likes
        b["totalReplies"] += replies
        b["totalReposts"] += reposts
        b["totalQuotes"] += quotes
        b["totalShares"] += shares
        if has_media:
            b["mediaPosts"] += 1
            media_posts += 1
        if has_attachment:
            b["attachmentPosts"] += 1
            attachment_posts += 1

        total_likes += likes
        total_replies += replies
        total_reposts += reposts
        total_quotes += quotes
        total_shares += shares

        ts = row.get("posted_at")
        if ts:
            ts_str = str(ts)
            if b["newestPostedAt"] is None or ts_str > b["newestPostedAt"]:
                b["newestPostedAt"] = ts_str
            if b["oldestPostedAt"] is None or ts_str < b["oldestPostedAt"]:
                b["oldestPostedAt"] = ts_str
            if newest_posted_at is None or ts_str > newest_posted_at:
                newest_posted_at = ts_str
            if oldest_posted_at is None or ts_str < oldest_posted_at:
                oldest_posted_at = ts_str

    accounts = []
    for b in by_account.values():
        entry = dict(b)
        cnt = entry["postCount"]
        entry["avgLikes"] = round(entry["totalLikes"] / cnt, 2) if cnt else 0
        entry["avgReplies"] = round(entry["totalReplies"] / cnt, 2) if cnt else 0
        entry["avgReposts"] = round(entry["totalReposts"] / cnt, 2) if cnt else 0
        accounts.append(entry)

    top_posts = [
        {
            "id": r.get("id"),
            "code": r.get("code"),
            "username": r.get("username"),
            "posted_at": r.get("posted_at"),
            "likes": int(r.get("likes") or 0),
            "replies": int(r.get("replies") or 0),
            "reposts": int(r.get("reposts") or 0),
            "text": str(r.get("text") or "")[:180],
            "url": r.get("url"),
        }
        for r in sorted(rows, key=lambda x: int(x.get("likes") or 0), reverse=True)[:5]
    ]

    return {
        "actor": ACTOR_URL,
        "query": query or {},
        "totalPosts": len(rows),
        "accountCount": len(accounts),
        "totalLikes": total_likes,
        "totalReplies": total_replies,
        "totalReposts": total_reposts,
        "totalQuotes": total_quotes,
        "totalShares": total_shares,
        "mediaPosts": media_posts,
        "attachmentPosts": attachment_posts,
        "newestPostedAt": newest_posted_at,
        "oldestPostedAt": oldest_posted_at,
        "accounts": accounts,
        "topPosts": top_posts,
    }


def handle_tool_call(
    name: str,
    args: dict[str, Any] | None = None,
    *,
    token: str | None = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> dict[str, Any]:
    args = args or {}
    if name == "get_threads_posts":
        payload = build_threads_payload("posts", args)
        items = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        return {"actor": ACTOR_URL, "query": payload, "count": len(items), "posts": items}
    if name == "get_threads_profiles":
        payload = build_threads_payload("profiles", args)
        items = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        return {"actor": ACTOR_URL, "query": payload, "count": len(items), "profiles": items}
    if name == "get_threads_replies":
        has_post_urls = isinstance(args.get("postUrls"), list) and any(str(u).strip() for u in args["postUrls"])
        mode = "post_replies" if has_post_urls else "replies"
        payload = build_threads_payload(mode, args)
        items = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        return {"actor": ACTOR_URL, "query": payload, "count": len(items), "replies": items}
    if name == "get_threads_reposts":
        payload = build_threads_payload("reposts", args)
        items = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        return {"actor": ACTOR_URL, "query": payload, "count": len(items), "reposts": items}
    if name == "summarize_threads_account":
        payload = build_threads_payload("posts", {**args, "postUrls": []})
        items = call_apify_actor(payload, token=token, max_total_charge_usd=args.get("maxTotalChargeUsd"), http_post=http_post)
        return summarize_accounts(items, payload)
    raise ValueError(f"Unknown tool: {name}")


def handle_rpc_message(
    msg: dict[str, Any],
    *,
    token: str | None = None,
    http_post: Callable[[str, dict[str, str], bytes], tuple[int, str]] | None = None,
) -> dict[str, Any] | None:
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
        return {
            "jsonrpc": "2.0",
            "id": msg.get("id") if isinstance(msg, dict) else None,
            "error": {"code": -32600, "message": "Invalid JSON-RPC 2.0 request"},
        }
    if "id" not in msg:
        return None
    req_id, method = msg["id"], msg["method"]
    try:
        if method == "initialize":
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": PROTOCOL_VERSION,
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
                },
            }
        if method == "ping":
            return {"jsonrpc": "2.0", "id": req_id, "result": {}}
        if method == "tools/list":
            return {"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}}
        if method == "tools/call":
            params = msg.get("params") or {}
            data = handle_tool_call(params.get("name", ""), params.get("arguments") or {}, token=token, http_post=http_post)
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": json.dumps(data, indent=2)}],
                    "structuredContent": data,
                    "isError": False,
                },
            }
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Method not found: {method}"}}
    except Exception as exc:
        if method == "tools/call":
            return {"jsonrpc": "2.0", "id": req_id, "result": {"content": [{"type": "text", "text": f"Error: {exc}"}], "isError": True}}
        return {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32603, "message": str(exc)}}


def main() -> int:
    for line in sys.stdin:
        trimmed = line.strip()
        if not trimmed:
            continue
        try:
            parsed = json.loads(trimmed)
        except json.JSONDecodeError:
            sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}) + "\n")
            sys.stdout.flush()
            continue
        resp = handle_rpc_message(parsed)
        if resp is not None:
            sys.stdout.write(json.dumps(resp) + "\n")
            sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
