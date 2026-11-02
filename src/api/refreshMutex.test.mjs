import assert from "node:assert/strict";
import { test } from "node:test";

import { createRefreshMutex } from "./refreshMutex.mjs";

test("refresh mutex deduplicates concurrent callers", async () => {
  let calls = 0;
  const refresh = createRefreshMutex(async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 20));
    return "token-" + calls;
  });
  const [a, b, c] = await Promise.all([refresh(), refresh(), refresh()]);
  assert.equal(calls, 1);
  assert.equal(a, "token-1");
  assert.equal(b, "token-1");
  assert.equal(c, "token-1");
});

test("refresh mutex allows a second wave after the first settles", async () => {
  let calls = 0;
  const refresh = createRefreshMutex(async () => {
    calls += 1;
    return "t" + calls;
  });
  assert.equal(await refresh(), "t1");
  assert.equal(await refresh(), "t2");
  assert.equal(calls, 2);
});
