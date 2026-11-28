import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

test("production responses declare the baseline browser security headers", () => {
  const config = readFileSync(resolve(process.cwd(), "next.config.mjs"), "utf8");

  for (const header of ["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy"]) {
    assert.match(config, new RegExp(header));
  }
  assert.match(config, /poweredByHeader:\s*false/);
  const policy = readFileSync(resolve(process.cwd(), "src/lib/security/content-security-policy.mjs"), "utf8");
  assert.match(policy, /frame-ancestors 'none'/);
  assert.match(policy, /object-src 'none'/);
  assert.match(policy, /media-src 'self' blob: https:/);
});

test("upload routes retain a restrictive sandbox after global response headers", async () => {
  // @ts-expect-error Executable Next configuration shared with the build.
  const {default: config} = await import("../next.config.mjs");
  const rules = await config.headers();
  for (const source of ["/media/uploads/:path*", "/api/media/uploads/:path*"]) {
    const baseline = rules.findIndex((rule: any) => rule.source === "/(.*)");
    const index = rules.findIndex((rule: any) => rule.source === source);
    assert.ok(index > baseline);
    const policy = rules[index].headers.find((header: any) => header.key === "Content-Security-Policy").value;
    assert.match(policy, /(?:^|;\s*)sandbox(?:;|$)/);
    assert.doesNotMatch(policy, /sandbox\s+allow-/);
    assert.match(policy, /object-src 'none'/);
  }
});
