import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSiteMode } from "../src/lib/site-mode.ts";

test("only an explicit 'public' leaves preview mode", () => {
  assert.equal(resolveSiteMode("public"), "public");
  assert.equal(resolveSiteMode(" PUBLIC "), "public");
  for (const v of [undefined, "", "preview", "production", "true", "publik"]) assert.equal(resolveSiteMode(v), "preview", String(v));
});
