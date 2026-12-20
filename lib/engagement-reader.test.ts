import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { engagementReader, fetchEngagementBatch } from "./engagement-reader";

const env = process.env;
const originalFetch = globalThis.fetch;
afterEach(() => {
  process.env = env;
  globalThis.fetch = originalFetch;
});

test("optional engagement stays off without a key", async () => {
  process.env = { BLIPBIRD_API_KEY: " " };
  globalThis.fetch = async () => assert.fail("unexpected request");
  assert.equal(engagementReader(), null);
  await assert.rejects(fetchEngagementBatch(["1"]), /No engagement/);
});

test("one batch uses only the opted-in key and maps partial results by ID", async () => {
  process.env = { BLIPBIRD_API_KEY: " new ", TWITTER_API_KEY: "old" };
  const ids = Array.from({ length: 100 }, (_, i) => String(i + 1));
  globalThis.fetch = async (url, options) => {
    assert.equal(url, `https://api.blipbird.com/twitter/tweets?tweet_ids=${ids.join(",")}`);
    assert.equal(new Headers(options?.headers).get("x-api-key"), "new");
    assert.equal(options?.redirect, "error");
    return Response.json({ tweets: [{ id: "92", likeCount: 12 }] });
  };
  const found = await fetchEngagementBatch(ids);
  assert.equal(found.get("92")?.likeCount, 12);
  assert.equal(found.has("1"), false);
});

test("a legacy 410 never retries on a different host", async () => {
  process.env = { BLIPBIRD_API_KEY: " ", TWITTER_API_KEY: "old" };
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(new URL(String(url)).host, "api.twitterapi.io");
    assert.equal(new Headers(options?.headers).get("x-api-key"), "old");
    return new Response(null, { status: 410 });
  };
  await assert.rejects(fetchEngagementBatch(["123"]), /410/);
  assert.equal(calls, 1);
});

test("an API error is distinct from an empty list", async () => {
  process.env = { BLIPBIRD_API_KEY: "new" };
  globalThis.fetch = async () => Response.json({ status: "error", tweets: [] });
  await assert.rejects(fetchEngagementBatch(["1"]), /Invalid/);
  globalThis.fetch = async () => Response.json({ tweets: [] });
  assert.equal((await fetchEngagementBatch(["1"])).size, 0);
});
