import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  ACTOR_URL,
  PROTOCOL_VERSION,
  SERVER_NAME,
  TOOLS,
  buildApifyUrl,
  buildThreadsPayload,
  handleRpcMessage,
  summarizeAccounts,
} from "../src/server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAMPLE_PATH = path.resolve(__dirname, "../examples/live-sample-posts.json");
const SAMPLE_ROWS = JSON.parse(fs.readFileSync(SAMPLE_PATH, "utf-8"));

function mockFetch(rows = SAMPLE_ROWS) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify(rows),
    };
  };
  return { fetchImpl, calls };
}

test("initialize and tools/list return five read-only tools", async () => {
  const init = await handleRpcMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(init.result.protocolVersion, PROTOCOL_VERSION);
  assert.equal(init.result.serverInfo.name, SERVER_NAME);

  const listed = await handleRpcMessage({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
  assert.equal(listed.result.tools.length, 5);
  assert.deepEqual(
    listed.result.tools.map((t) => t.name),
    [
      "get_threads_posts",
      "get_threads_profiles",
      "get_threads_replies",
      "get_threads_reposts",
      "summarize_threads_account",
    ]
  );
  for (const tool of TOOLS) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
  }
});

test("buildThreadsPayload validates modes, dates, and bounds", () => {
  const postsPayload = buildThreadsPayload("posts", {
    usernames: ["natgeo", "@nasa"],
    maxResults: 50,
    postedAfter: "2026-12-01",
    postedBefore: "2026-12-25",
  });
  assert.deepEqual(postsPayload, {
    mode: "posts",
    usernames: ["natgeo", "@nasa"],
    postUrls: [],
    maxResults: 50,
    postedAfter: "2026-12-01",
    postedBefore: "2026-12-25",
  });

  const postReplies = buildThreadsPayload("post_replies", {
    postUrls: ["https://www.threads.com/@natgeo/post/DhVXfW7IGS9"],
    sort: "recent",
    includeNestedReplies: true,
    maxResults: 100,
  });
  assert.equal(postReplies.mode, "post_replies");
  assert.equal(postReplies.sort, "recent");
  assert.equal(postReplies.includeNestedReplies, true);

  assert.throws(
    () => buildThreadsPayload("posts", { usernames: ["natgeo"], postedAfter: "2026-12-25", postedBefore: "2026-12-01" }),
    /cannot be later/
  );
  assert.throws(() => buildThreadsPayload("posts", { usernames: ["natgeo"], postedAfter: "12/25/2026" }), /YYYY-MM-DD/);
  assert.throws(() => buildThreadsPayload("profiles", { usernames: [] }), /at least one/);
  assert.match(buildApifyUrl(0.25), /maxTotalChargeUsd=0\.25/);
});

test("get_threads_replies switches between replies and post_replies modes", async () => {
  const { fetchImpl, calls } = mockFetch();
  const r1 = await handleRpcMessage(
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "get_threads_replies",
        arguments: {
          postUrls: ["https://www.threads.com/@natgeo/post/DhVXfW7IGS9"],
          sort: "recent",
          includeNestedReplies: true,
          maxTotalChargeUsd: 0.15,
        },
      },
    },
    { token: "test-token", fetchImpl }
  );
  assert.equal(r1.result.isError, false);
  assert.equal(calls[0].body.mode, "post_replies");
  assert.equal(calls[0].body.includeNestedReplies, true);
  assert.match(calls[0].url, /maxTotalChargeUsd=0\.15/);

  const r2 = await handleRpcMessage(
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "get_threads_replies",
        arguments: { usernames: ["natgeo"], maxResults: 10 },
      },
    },
    { token: "test-token", fetchImpl }
  );
  assert.equal(r2.result.isError, false);
  assert.equal(calls[1].body.mode, "replies");
});

test("summarize_threads_account aggregates live @natgeo sample", () => {
  const summary = summarizeAccounts(SAMPLE_ROWS, { mode: "posts", usernames: ["natgeo"] });
  assert.equal(summary.actor, ACTOR_URL);
  assert.equal(summary.totalPosts, 5);
  assert.equal(summary.accountCount, 1);
  assert.equal(summary.totalLikes, 20481);
  assert.equal(summary.mediaPosts, 2);
  assert.equal(summary.accounts[0].username, "natgeo");
  assert.equal(summary.topPosts[0].code, "DhQigAxiezN");
  assert.equal(summary.topPosts[0].likes, 14488);
});

test("tools/call returns isError when APIFY_TOKEN is missing", async () => {
  const resp = await handleRpcMessage(
    {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "get_threads_posts", arguments: { usernames: ["natgeo"] } },
    },
    { token: "" }
  );
  assert.equal(resp.result.isError, true);
  assert.match(resp.result.content[0].text, /APIFY_TOKEN/);
});
