#!/usr/bin/env node
/**
 * Zero-dependency MIT-licensed MCP stdio server for:
 * Threads Scraper: User Posts, Replies & Profile, No Login on Apify.
 *
 * Actor URL: https://apify.com/benthepythondev/threads-user-posts-scraper
 * Hosted MCP: https://mcp.apify.com/?actors=benthepythondev/threads-user-posts-scraper
 * Endpoint: POST https://api.apify.com/v2/acts/benthepythondev~threads-user-posts-scraper/run-sync-get-dataset-items
 */

import readline from "node:readline";
import { fileURLToPath } from "node:url";

export const SERVER_NAME = "apify-threads-user-posts-scraper-mcp";
export const SERVER_VERSION = "1.0.0";
export const PROTOCOL_VERSION = "2025-06-18";
export const ACTOR_SLUG = "benthepythondev~threads-user-posts-scraper";
export const ACTOR_URL = "https://apify.com/benthepythondev/threads-user-posts-scraper";
export const HOSTED_MCP_URL = "https://mcp.apify.com/?actors=benthepythondev/threads-user-posts-scraper";
export const APIFY_SYNC_URL = `https://api.apify.com/v2/acts/${ACTOR_SLUG}/run-sync-get-dataset-items`;

export const MAX_TARGETS = 500;
export const MAX_RESULTS = 100000;
export const SORT_MODES = ["top", "recent"];
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const USERNAMES_PROP = {
  type: "array",
  items: { type: "string" },
  minItems: 1,
  maxItems: MAX_TARGETS,
  default: ["natgeo"],
  description: "Public Threads usernames, @handles, or threads.com/@... profile URLs (up to 500).",
};

const POST_URLS_PROP = {
  type: "array",
  items: { type: "string" },
  maxItems: MAX_TARGETS,
  default: [],
  description: "Threads post URLs (up to 500). In posts mode each URL returns that post; in post_replies mode it returns replies under it.",
};

const MAX_RESULTS_PROP = {
  type: "integer",
  minimum: 1,
  maximum: MAX_RESULTS,
  default: 20,
  description: "Maximum rows to save per username or post URL (1 to 100,000, newest first).",
};

const POSTED_AFTER_PROP = {
  type: "string",
  description: "Optional UTC start date (YYYY-MM-DD). Reading stops once older posts are reached.",
};

const POSTED_BEFORE_PROP = {
  type: "string",
  description: "Optional UTC end date (YYYY-MM-DD). Only rows posted on or before this date are returned.",
};

const MAX_CHARGE_PROP = {
  type: "number",
  minimum: 0.01,
  maximum: 100,
  description: "Optional Apify run spend cap in USD passed as query parameter maxTotalChargeUsd.",
};

export const TOOLS = [
  {
    name: "get_threads_posts",
    title: "Get Meta Threads User Posts or Exact Post URLs",
    description:
      "Fetch public Threads posts for one or more @usernames (full history back to first post, newest first) or exact postUrls via benthepythondev/threads-user-posts-scraper on Apify. Supports UTC date windows (postedAfter/postedBefore) and returns full text, attachment_text, likes, replies, reposts, quotes, shares, mentions, links, image_urls, and video_urls.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        usernames: USERNAMES_PROP,
        postUrls: POST_URLS_PROP,
        maxResults: MAX_RESULTS_PROP,
        postedAfter: POSTED_AFTER_PROP,
        postedBefore: POSTED_BEFORE_PROP,
        maxTotalChargeUsd: MAX_CHARGE_PROP,
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_threads_profiles",
    title: "Get Meta Threads Profile Metrics & Engagement Rate",
    description:
      "Fetch public Threads profile metadata (1 row per account) including followers, biography, bio_links, is_verified, is_private, last_post_at, recent_posts_sampled, recent_avg_likes, recent_avg_replies, and engagement_rate.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        usernames: USERNAMES_PROP,
        maxTotalChargeUsd: MAX_CHARGE_PROP,
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_threads_replies",
    title: "Get Meta Threads Account Replies or Post Reply Threads",
    description:
      "Fetch either the replies written by Threads accounts (pass usernames) or the reply thread under specific Threads post links (pass postUrls, with optional sort='top'|'recent' and includeNestedReplies).",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        usernames: { ...USERNAMES_PROP, default: [] },
        postUrls: POST_URLS_PROP,
        maxResults: MAX_RESULTS_PROP,
        postedAfter: POSTED_AFTER_PROP,
        postedBefore: POSTED_BEFORE_PROP,
        sort: {
          type: "string",
          enum: SORT_MODES,
          default: "top",
          description: "Reply order when fetching replies under postUrls: top or recent.",
        },
        includeNestedReplies: {
          type: "boolean",
          default: false,
          description: "When fetching postUrls replies, also collect nested answers under each reply.",
        },
        maxTotalChargeUsd: MAX_CHARGE_PROP,
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_threads_reposts",
    title: "Get Meta Threads Account Reposts",
    description:
      "Fetch public reposts published by one or more Threads accounts, including original post content plus reposted_by and reposted_at timestamps, with optional UTC date window filtering.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        usernames: USERNAMES_PROP,
        maxResults: MAX_RESULTS_PROP,
        postedAfter: POSTED_AFTER_PROP,
        postedBefore: POSTED_BEFORE_PROP,
        maxTotalChargeUsd: MAX_CHARGE_PROP,
      },
      additionalProperties: false,
    },
  },
  {
    name: "summarize_threads_account",
    title: "Summarize Meta Threads Account Engagement & Top Posts",
    description:
      "Fetch public Threads posts for one or more accounts and compute per-account engagement statistics: post count, total and average likes/replies/reposts/quotes/shares, media and attachment_text counts, date range, and top posts by likes.",
    annotations: TOOL_ANNOTATIONS,
    inputSchema: {
      type: "object",
      properties: {
        usernames: USERNAMES_PROP,
        maxResults: MAX_RESULTS_PROP,
        postedAfter: POSTED_AFTER_PROP,
        postedBefore: POSTED_BEFORE_PROP,
        maxTotalChargeUsd: MAX_CHARGE_PROP,
      },
      additionalProperties: false,
    },
  },
];

function clampInt(value, minVal, maxVal, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") throw new Error(`Expected an integer, got boolean ${JSON.stringify(value)}`);
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Expected an integer, got ${JSON.stringify(value)}`);
  const i = Math.trunc(n);
  if (i < minVal || i > maxVal) throw new Error(`Value ${i} out of range [${minVal}, ${maxVal}]`);
  return i;
}

function cleanStringList(raw, fieldName, fallback = []) {
  const input = raw === undefined || raw === null ? fallback : raw;
  if (!Array.isArray(input)) {
    throw new Error(`${fieldName} must be an array of strings`);
  }
  if (input.length > MAX_TARGETS) {
    throw new Error(`${fieldName} supports at most ${MAX_TARGETS} entries per call`);
  }
  return input.map((v) => String(v ?? "").trim()).filter(Boolean);
}

function validateIsoDate(value, fieldName) {
  if (value === undefined || value === null || value === "") return undefined;
  const s = String(value).trim();
  if (!ISO_DATE_RE.test(s)) {
    throw new Error(`${fieldName} must use YYYY-MM-DD format, got ${JSON.stringify(value)}`);
  }
  return s;
}

export function buildThreadsPayload(mode, args = {}) {
  const usernames = cleanStringList(args.usernames, "usernames", mode === "post_replies" ? [] : ["natgeo"]);
  const postUrls = cleanStringList(args.postUrls, "postUrls", []);
  const postedAfter = validateIsoDate(args.postedAfter, "postedAfter");
  const postedBefore = validateIsoDate(args.postedBefore, "postedBefore");
  if (postedAfter && postedBefore && postedAfter > postedBefore) {
    throw new Error(`postedAfter (${postedAfter}) cannot be later than postedBefore (${postedBefore})`);
  }

  if (mode === "profiles") {
    if (usernames.length === 0) throw new Error("usernames must contain at least one Threads username or profile URL");
    return { mode: "profiles", usernames };
  }

  if (mode === "post_replies") {
    if (postUrls.length === 0) throw new Error("postUrls must contain at least one Threads post URL for post_replies");
    const sort = String(args.sort ?? "top").trim().toLowerCase() || "top";
    if (!SORT_MODES.includes(sort)) {
      throw new Error(`sort must be one of: ${SORT_MODES.join(", ")}`);
    }
    return {
      mode: "post_replies",
      postUrls,
      maxResults: clampInt(args.maxResults, 1, MAX_RESULTS, 20),
      sort,
      includeNestedReplies: Boolean(args.includeNestedReplies),
    };
  }

  if (mode === "posts") {
    if (postUrls.length === 0 && usernames.length === 0) {
      throw new Error("Provide at least one username in usernames or one post link in postUrls");
    }
    const payload = {
      mode: "posts",
      usernames: postUrls.length > 0 ? [] : usernames,
      postUrls,
      maxResults: clampInt(args.maxResults, 1, MAX_RESULTS, 20),
    };
    if (postedAfter) payload.postedAfter = postedAfter;
    if (postedBefore) payload.postedBefore = postedBefore;
    return payload;
  }

  if (mode === "replies" || mode === "reposts") {
    if (usernames.length === 0) throw new Error(`usernames must contain at least one Threads username for ${mode}`);
    const payload = {
      mode,
      usernames,
      maxResults: clampInt(args.maxResults, 1, MAX_RESULTS, 20),
    };
    if (postedAfter) payload.postedAfter = postedAfter;
    if (postedBefore) payload.postedBefore = postedBefore;
    return payload;
  }

  throw new Error(`Unsupported mode: ${mode}`);
}

export function buildApifyUrl(maxTotalChargeUsd) {
  const params = new URLSearchParams({ clean: "true", format: "json" });
  if (maxTotalChargeUsd !== undefined && maxTotalChargeUsd !== null && maxTotalChargeUsd !== "") {
    const cap = Number(maxTotalChargeUsd);
    if (!Number.isFinite(cap) || cap < 0.01 || cap > 100) {
      throw new Error("maxTotalChargeUsd must be between 0.01 and 100");
    }
    params.set("maxTotalChargeUsd", String(cap));
  }
  return `${APIFY_SYNC_URL}?${params.toString()}`;
}

export async function callApifyActor(payload, options = {}) {
  const token = (options.token ?? process.env.APIFY_TOKEN ?? "").trim();
  if (!token) {
    throw new Error(
      "APIFY_TOKEN environment variable is required. Get a token at https://console.apify.com/settings/integrations"
    );
  }
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const url = buildApifyUrl(options.maxTotalChargeUsd);
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Apify API error HTTP ${response.status}: ${text.slice(0, 300)}`);
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error("Unexpected Apify dataset response: expected JSON array");
  return parsed.filter((row) => row && typeof row === "object" && (row.id || row.url || row.username));
}

export function summarizeAccounts(rows, query = {}) {
  const byAccount = new Map();
  let totalLikes = 0;
  let totalReplies = 0;
  let totalReposts = 0;
  let totalQuotes = 0;
  let totalShares = 0;
  let mediaPosts = 0;
  let attachmentPosts = 0;
  let newestPostedAt = null;
  let oldestPostedAt = null;

  for (const row of rows) {
    const username = String(row.username ?? "unknown").trim() || "unknown";
    if (!byAccount.has(username)) {
      byAccount.set(username, {
        username,
        full_name: row.full_name ?? null,
        author_id: row.author_id ?? null,
        is_verified: row.is_verified ?? null,
        postCount: 0,
        totalLikes: 0,
        totalReplies: 0,
        totalReposts: 0,
        totalQuotes: 0,
        totalShares: 0,
        mediaPosts: 0,
        attachmentPosts: 0,
        newestPostedAt: null,
        oldestPostedAt: null,
      });
    }
    const b = byAccount.get(username);
    const likes = Number(row.likes ?? 0) || 0;
    const replies = Number(row.replies ?? 0) || 0;
    const reposts = Number(row.reposts ?? 0) || 0;
    const quotes = Number(row.quotes ?? 0) || 0;
    const shares = Number(row.shares ?? 0) || 0;
    const hasMedia = (Array.isArray(row.image_urls) && row.image_urls.length > 0) ||
      (Array.isArray(row.video_urls) && row.video_urls.length > 0);
    const hasAttachment = Boolean(row.attachment_text);

    b.postCount += 1;
    b.totalLikes += likes;
    b.totalReplies += replies;
    b.totalReposts += reposts;
    b.totalQuotes += quotes;
    b.totalShares += shares;
    if (hasMedia) {
      b.mediaPosts += 1;
      mediaPosts += 1;
    }
    if (hasAttachment) {
      b.attachmentPosts += 1;
      attachmentPosts += 1;
    }

    totalLikes += likes;
    totalReplies += replies;
    totalReposts += reposts;
    totalQuotes += quotes;
    totalShares += shares;

    if (row.posted_at) {
      const ts = String(row.posted_at);
      if (!b.newestPostedAt || ts > b.newestPostedAt) b.newestPostedAt = ts;
      if (!b.oldestPostedAt || ts < b.oldestPostedAt) b.oldestPostedAt = ts;
      if (!newestPostedAt || ts > newestPostedAt) newestPostedAt = ts;
      if (!oldestPostedAt || ts < oldestPostedAt) oldestPostedAt = ts;
    }
  }

  const accounts = Array.from(byAccount.values()).map((a) => ({
    ...a,
    avgLikes: a.postCount ? Number((a.totalLikes / a.postCount).toFixed(2)) : 0,
    avgReplies: a.postCount ? Number((a.totalReplies / a.postCount).toFixed(2)) : 0,
    avgReposts: a.postCount ? Number((a.totalReposts / a.postCount).toFixed(2)) : 0,
  }));

  const topPosts = [...rows]
    .sort((a, b) => (Number(b.likes ?? 0) || 0) - (Number(a.likes ?? 0) || 0))
    .slice(0, 5)
    .map((r) => ({
      id: r.id,
      code: r.code,
      username: r.username,
      posted_at: r.posted_at,
      likes: r.likes ?? 0,
      replies: r.replies ?? 0,
      reposts: r.reposts ?? 0,
      text: String(r.text ?? "").slice(0, 180),
      url: r.url,
    }));

  return {
    actor: ACTOR_URL,
    query,
    totalPosts: rows.length,
    accountCount: accounts.length,
    totalLikes,
    totalReplies,
    totalReposts,
    totalQuotes,
    totalShares,
    mediaPosts,
    attachmentPosts,
    newestPostedAt,
    oldestPostedAt,
    accounts,
    topPosts,
  };
}

export async function handleToolCall(name, args = {}, options = {}) {
  if (name === "get_threads_posts") {
    const payload = buildThreadsPayload("posts", args);
    const items = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return { actor: ACTOR_URL, query: payload, count: items.length, posts: items };
  }
  if (name === "get_threads_profiles") {
    const payload = buildThreadsPayload("profiles", args);
    const items = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return { actor: ACTOR_URL, query: payload, count: items.length, profiles: items };
  }
  if (name === "get_threads_replies") {
    const hasPostUrls = Array.isArray(args.postUrls) && args.postUrls.some((u) => String(u ?? "").trim());
    const mode = hasPostUrls ? "post_replies" : "replies";
    const payload = buildThreadsPayload(mode, args);
    const items = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return { actor: ACTOR_URL, query: payload, count: items.length, replies: items };
  }
  if (name === "get_threads_reposts") {
    const payload = buildThreadsPayload("reposts", args);
    const items = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return { actor: ACTOR_URL, query: payload, count: items.length, reposts: items };
  }
  if (name === "summarize_threads_account") {
    const payload = buildThreadsPayload("posts", { ...args, postUrls: [] });
    const items = await callApifyActor(payload, { ...options, maxTotalChargeUsd: args.maxTotalChargeUsd });
    return summarizeAccounts(items, payload);
  }
  throw new Error(`Unknown tool: ${name}`);
}

export async function handleRpcMessage(msg, options = {}) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return { jsonrpc: "2.0", id: msg?.id ?? null, error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" } };
  }
  if (msg.id === undefined) return null;
  try {
    if (msg.method === "initialize") {
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
        },
      };
    }
    if (msg.method === "ping") return { jsonrpc: "2.0", id: msg.id, result: {} };
    if (msg.method === "tools/list") return { jsonrpc: "2.0", id: msg.id, result: { tools: TOOLS } };
    if (msg.method === "tools/call") {
      const data = await handleToolCall(msg.params?.name, msg.params?.arguments ?? {}, options);
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
          isError: false,
        },
      };
    }
    return { jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: `Method not found: ${msg.method}` } };
  } catch (err) {
    if (msg.method === "tools/call") {
      return { jsonrpc: "2.0", id: msg.id, result: { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true } };
    }
    return { jsonrpc: "2.0", id: msg.id, error: { code: -32603, message: err.message } };
  }
}

function startStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n");
      return;
    }
    const response = await handleRpcMessage(parsed);
    if (response !== null) process.stdout.write(JSON.stringify(response) + "\n");
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  startStdioServer();
}
