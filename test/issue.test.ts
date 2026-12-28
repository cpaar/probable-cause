import assert from "node:assert/strict";
import { test } from "node:test";
import { plain } from "../src/issue.ts";

test("text from logs cannot ping, link, embed or add markup", () => {
  const out = plain("ping @octocat see [here](https://evil.test) ![x](http://a.b) <img src=x> #12\n# title `code`");
  assert.doesNotMatch(out, /@octocat|:\/\/|<img|#12|\n/);
  assert.doesNotMatch(out, /(^|[^\\])[[\]`]/);
});
