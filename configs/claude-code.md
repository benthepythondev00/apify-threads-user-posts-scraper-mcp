# Claude Code MCP Setup

Add the local Node.js stdio server:

```bash
claude mcp add apify-threads-user-posts-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- node "/ABSOLUTE/PATH/TO/apify-threads-user-posts-scraper-mcp/src/server.mjs"
```

Or add the Python stdio server:

```bash
claude mcp add apify-threads-user-posts-scraper \
  -e APIFY_TOKEN=YOUR_APIFY_TOKEN \
  -- python3 "/ABSOLUTE/PATH/TO/apify-threads-user-posts-scraper-mcp/python/threads_user_posts_apify_mcp.py"
```

Or connect directly to Hosted Apify MCP without cloning:

```bash
claude mcp add --transport http apify-threads-scraper \
  "https://mcp.apify.com/?actors=benthepythondev/threads-user-posts-scraper" \
  --header "Authorization: Bearer YOUR_APIFY_TOKEN"
```
