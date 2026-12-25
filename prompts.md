# Ready-to-Use Prompts for Threads Scraper MCP

Copy any prompt below into Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, or Codex CLI once the MCP server is connected.

## 1. Export recent posts in a UTC date window

> Use `get_threads_posts` for `["natgeo", "nasa"]` with `postedAfter: "2026-12-01"`, `maxResults: 25`, and `maxTotalChargeUsd: 0.20`. Return a Markdown table with `username`, `posted_at`, `likes`, `replies`, `reposts`, and `url`.

## 2. Vet creator profiles before scraping full history

> Call `get_threads_profiles` for `["natgeo", "nasa", "mosseri"]`. Compare `followers`, `engagement_rate`, `recent_avg_likes`, `recent_avg_replies`, `bio_links`, and `last_post_at`.

## 3. Pull nested replies under a Threads post link

> Run `get_threads_replies` with `postUrls: ["https://www.threads.com/@natgeo/post/DhVXfW7IGS9"]`, `sort: "recent"`, `includeNestedReplies: true`, and `maxResults: 50`. Group the top recurring questions or themes from the replies.

## 4. Audit what an account has reposted

> Call `get_threads_reposts` for `["mosseri"]` with `maxResults: 20` and list each original author (`username`), `reposted_at`, `likes`, and `url`.

## 5. Summarize account engagement and top posts

> Run `summarize_threads_account` for `["natgeo"]` with `maxResults: 25`. Report total likes, average likes and replies per post, media post share, and the top 3 posts by likes.
