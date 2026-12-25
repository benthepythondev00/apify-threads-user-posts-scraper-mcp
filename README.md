# Threads Scraper MCP Wrapper Kit for Apify (MIT)

Threads Scraper MCP is an open-source, MIT-licensed Model Context Protocol (MCP) stdio wrapper and hosted MCP configuration kit for the [Threads Scraper: User Posts, Replies & Profile, No Login](https://apify.com/benthepythondev/threads-user-posts-scraper) Actor on Apify. It connects Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Codex CLI, and OpenAI Agents SDK to public Meta Threads posts, account replies, reposts, profile metrics (`followers`, `biography`, `bio_links`, `engagement_rate`), and nested post reply threads with UTC date windows (`postedAfter`/`postedBefore`) and up to 43 structured fields per row without a Threads login, cookies, or headless browser.

- **Runtimes:** Zero-dependency Node.js (`>= 18`, `src/server.mjs`) and Python (`>= 3.10`, `python/threads_user_posts_apify_mcp.py`)
- **Apify Actor:** [benthepythondev/threads-user-posts-scraper](https://apify.com/benthepythondev/threads-user-posts-scraper) (Actor ID `aLo8joHi4nYFptyfN`, 4,078 total runs, 19 total users, 87/87 succeeded in the last 30 days)
- **Hosted Apify MCP:** `https://mcp.apify.com/?actors=benthepythondev/threads-user-posts-scraper` (tool `benthepythondev--threads-user-posts-scraper`)
- **REST Endpoint:** `POST https://api.apify.com/v2/acts/benthepythondev~threads-user-posts-scraper/run-sync-get-dataset-items?clean=true&format=json`
- **Companion templates:** [n8n and Make.com workflow templates](https://github.com/benthepythondev00/apify-threads-user-posts-scraper-n8n-make-templates)
- **License:** MIT (`LICENSE`)
- **Author:** [benthepythondev00](https://github.com/benthepythondev00)
- **Last verified:** 2026-12-25 (live Apify run `1cYgGtojPdoFhcNvg`, dataset `8GBtQ9xLjaepaLXjo`, build `1.0.25`, 5 `@natgeo` posts in 9.1 seconds)

## Why use this instead of building a custom Threads scraper?

| Requirement | DIY Threads Scraper | Threads Scraper on Apify |
|---|---|---|
| Login wall and pagination | Logged-out browser stops after a few posts and rotates session tokens | Reads public account tabs back to the first post with residential rotation; authenticate only with `APIFY_TOKEN` |
| Five collection modes | Separate scrapers for posts, replies, reposts, profiles, and reply threads | One Actor with `mode`: `posts`, `replies`, `reposts`, `profiles`, and `post_replies` (with `sort` and `includeNestedReplies`) |
| Structured fields and attachments | Missing long `attachment_text` snippets, stable `author_id`, or expanded links | Up to 43 flat fields including `attachment_text`, `author_id`, `likes`, `replies`, `reposts`, `quotes`, `shares`, `mentions`, `links`, `image_urls`, `video_urls`, and `engagement_rate` |
| Incremental daily runs | Re-fetching full history every day | Built-in `postedAfter` and `postedBefore` UTC date filters stop paging as soon as older posts are reached |
| Cost control | Uncapped proxy and compute bills | Transparent pay-per-event pricing ($0.003/row on Free, down to $0.00255/row on Gold+) with optional `maxTotalChargeUsd` spend cap |

This project is an independent open-source wrapper and is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc. or Threads. It accesses only public profile and post data.

## What tools does this MCP server provide?

All five tools are read-only (`readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: true`).

| Tool | Purpose | Key arguments |
|---|---|---|
| `get_threads_posts` | Fetch public Threads posts for `@usernames` (full history, newest first) or exact `postUrls` | `usernames`, `postUrls`, `maxResults`, `postedAfter`, `postedBefore`, `maxTotalChargeUsd` |
| `get_threads_profiles` | Fetch profile metadata (1 row per account): `followers`, `biography`, `bio_links`, `is_verified`, `last_post_at`, `recent_avg_likes`, `recent_avg_replies`, `engagement_rate` | `usernames`, `maxTotalChargeUsd` |
| `get_threads_replies` | Fetch replies written by accounts (`usernames`) or reply threads under post links (`postUrls`, with `sort` and `includeNestedReplies`) | `usernames`, `postUrls`, `maxResults`, `postedAfter`, `postedBefore`, `sort`, `includeNestedReplies`, `maxTotalChargeUsd` |
| `get_threads_reposts` | Fetch reposts by accounts with original content plus `reposted_by` and `reposted_at` | `usernames`, `maxResults`, `postedAfter`, `postedBefore`, `maxTotalChargeUsd` |
| `summarize_threads_account` | Aggregate per-account post counts, total and average likes/replies/reposts/quotes/shares, media counts, date range, and top 5 posts by likes | `usernames`, `maxResults`, `postedAfter`, `postedBefore`, `maxTotalChargeUsd` |

## Quick start (2 minutes)

1. Get your Apify API token from [Apify Console Integrations](https://console.apify.com/settings/integrations) and review the Actor on [Apify Store](https://apify.com/benthepythondev/threads-user-posts-scraper).
2. Clone this repository (no `npm install` or `pip install` needed):

```bash
git clone https://github.com/benthepythondev00/apify-threads-user-posts-scraper-mcp.git
cd apify-threads-user-posts-scraper-mcp
```

3. Run the offline test suite to verify both runtimes:

```bash
node --test tests/test_wrapper.mjs
python3 -m unittest discover -s tests -p "test_*.py" -v
```

4. Add the server to your MCP client using the copy-paste configs below, or connect directly to Hosted Apify MCP without cloning.

## Copy-paste MCP client configs

Ready-to-use config files live in `configs/`.

### Hosted Apify MCP (Streamable HTTP, no local clone)

```json
{
  "mcpServers": {
    "apify-threads-scraper": {
      "url": "https://mcp.apify.com/?actors=benthepythondev/threads-user-posts-scraper",
      "headers": {
        "Authorization": "Bearer YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### Claude Desktop (`configs/claude-desktop.json`)

```json
{
  "mcpServers": {
    "apify-threads-user-posts-scraper": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/apify-threads-user-posts-scraper-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### Claude Code (`configs/claude-code.md`)

```bash
claude mcp add apify-threads-user-posts-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- node "/ABSOLUTE/PATH/TO/apify-threads-user-posts-scraper-mcp/src/server.mjs"
```

### Cursor (`configs/cursor.mcp.json`) and Windsurf (`configs/windsurf.mcp.json`)

```json
{
  "mcpServers": {
    "apify-threads-user-posts-scraper": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/apify-threads-user-posts-scraper-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### VS Code (`configs/vscode.mcp.json`)

Copy `configs/vscode.mcp.json` into `.vscode/mcp.json`. VS Code prompts for `APIFY_TOKEN` securely instead of storing it in plaintext.

### Codex CLI (`configs/codex-cli.toml`)

```toml
[mcp_servers.apify-threads-user-posts-scraper]
command = "node"
args = ["/ABSOLUTE/PATH/TO/apify-threads-user-posts-scraper-mcp/src/server.mjs"]

[mcp_servers.apify-threads-user-posts-scraper.env]
APIFY_TOKEN = "YOUR_APIFY_TOKEN"
```

### Python runtime alternative

Replace `"command": "node"` and `"src/server.mjs"` with `"command": "python3"` and `"python/threads_user_posts_apify_mcp.py"` in any config above. Both runtimes expose the exact same five MCP tools and JSON-RPC 2.0 interface.

### OpenAI Responses API and Agents SDK

- Remote MCP config: `configs/chatgpt-responses-api.json`
- Python Agents SDK stdio script: `configs/openai-agents-sdk.py`
- Ready-to-run prompts: `prompts.md`

## Live sample output (verified 2026-12-25)

The full 5-post JSON dataset from Apify run `1cYgGtojPdoFhcNvg` (dataset `8GBtQ9xLjaepaLXjo`, build `1.0.25`) is committed in `examples/live-sample-posts.json`. Request payload:

```json
{
  "mode": "posts",
  "usernames": ["natgeo"],
  "maxResults": 5
}
```

Excerpt from post `DhVXfW7IGS9` (`id: "4059253949132203197"`):

```json
{
  "record_type": "post",
  "id": "4059253949132203197",
  "code": "DhVXfW7IGS9",
  "url": "https://www.threads.com/@natgeo/post/DhVXfW7IGS9",
  "username": "natgeo",
  "author_id": "63269174602",
  "full_name": "National Geographic",
  "is_verified": true,
  "text": "Christmas Eve has two types of people: those watching festive films and those discovering how difficult it is to wrap a cylindrical object",
  "attachment_text": null,
  "posted_at": "2026-12-24T14:00:19+00:00",
  "likes": 3037,
  "replies": 74,
  "reposts": 44,
  "quotes": 3,
  "shares": 8,
  "is_reply": false,
  "is_pinned": false,
  "is_edited": false,
  "mentions": [],
  "links": [],
  "image_urls": [],
  "video_urls": [],
  "scraped_at": "2026-12-25T02:56:53.980730+00:00"
}
```

## Apify pay-per-event pricing

Verified from [Threads Scraper on Apify](https://apify.com/benthepythondev/threads-user-posts-scraper) on 2026-12-25:

| Apify Plan | Per Saved Row (`apify-default-dataset-item`) | Per 1,000 Rows | Run Start (`apify-actor-start`, per GB) |
|---|---|---|---|
| Free | $0.003 | $3.00 | $0.00005 |
| Bronze | $0.00285 | $2.85 | $0.0000475 |
| Silver | $0.0027 | $2.70 | $0.000045 |
| Gold | $0.00255 | $2.55 | $0.0000425 |
| Platinum | $0.00255 | $2.55 | $0.0000425 |
| Diamond | $0.00255 | $2.55 | $0.0000425 |

## Frequently asked questions

### Does this MCP server require a Threads login or cookies?
No. All requests authenticate only with your Apify API token (`APIFY_TOKEN`) and read public Threads profiles, posts, replies, and reposts.

### How can I keep daily monitoring runs fast and low cost?
Use `postedAfter` (for example yesterday's UTC date `YYYY-MM-DD`) in `get_threads_posts`, `get_threads_replies`, or `get_threads_reposts`, and pass `maxTotalChargeUsd` to enforce a hard spend ceiling per call. For influencer vetting, call `get_threads_profiles` first because it charges only 1 row per account.

### Are there n8n and Make.com templates for the same Actor?
Yes. See the companion repository: [benthepythondev00/apify-threads-user-posts-scraper-n8n-make-templates](https://github.com/benthepythondev00/apify-threads-user-posts-scraper-n8n-make-templates).
