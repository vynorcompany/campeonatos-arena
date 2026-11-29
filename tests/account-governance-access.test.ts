import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { canManageAccountGovernance } from "../src/lib/auth/account-governance";
import * as contracts from "../src/lib/backend/contracts/arena-settings";
import { z } from "zod";

test("central governance cannot be delegated to an arena owner or collaborator", () => {
  for (const arenaRole of ["VIEWER", "STAFF", "ADMIN", "OWNER", null]) assert.equal(canManageAccountGovernance({ arenaRole, systemRole: "VIEWER" }), false);
  assert.equal(canManageAccountGovernance({ arenaRole: "OWNER", systemRole: "VIEWER" }), false);
  assert.equal(canManageAccountGovernance({ arenaRole: null, systemRole: "SUPER_ADMIN" }), true);
});

test("privacy and policy API reads and writes reject a collaborator even with general settings permission", async () => {
  let arenaRole = "ADMIN", systemRole = "VIEWER", mutations = 0, reads = 0;
  const modules: Record<string, unknown> = {
    "next/server": { NextResponse: { json: (body: unknown, init?: ResponseInit) => Response.json(body, init) } },
    "next/navigation": { notFound: () => { throw new Error("not found"); } },
    "zod": { z },
    "@/lib/auth/account-governance": { canManageAccountGovernance },
    "@/lib/backend/services/management-session": { requireArenaAccess: async () => ({ arenaId: "own", arenaRole, systemRole, editPermissions: ["arena:settings"] }) },
    "@/lib/permissions": { canPerformPermission: () => true },
    "@/lib/backend/contracts/arena-settings": contracts,
    "@/lib/backend/services/arena-settings": { resolvePrinterSettings: async () => ({}), resolvePolicySettings: async () => { reads++; return {}; }, resolvePrivacySettings: async () => { reads++; return {}; } },
    "@/lib/backend/origin-policy": { allowedFrontendOrigin: () => true },
    "@/lib/http/json-body": { readBoundedJson: async () => { mutations++; return { fields: { cancellationPolicy: "Valid policy", cancellationPolicyPublished: "on" } }; }, RequestBodyTooLargeError: class extends Error {} },
    "@/lib/backend/services/printer-settings-actions": {},
    "@/lib/backend/services/cancellation-policy-actions": { saveCancellationPolicyAction: async () => ({ error: null }) },
    "@/lib/backend/services/privacy-management-actions": {},
  };
  const load = (path: string) => { const exported: Record<string, Function> = {}; vm.runInNewContext(ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: exported, FormData, process: { env: {} }, require: (name: string) => { assert.ok(name in modules, name); return modules[name]; } }); return exported; };
  const get = load("src/app/api/management/settings/[area]/route.ts").GET;
  const post = load("src/app/api/management/settings/actions/[operation]/route.ts").POST;
  const request = { nextUrl: new URL("https://fixture.invalid/api/management/settings/privacy"), headers: new Headers({ origin: "https://fixture.invalid" }) };
  for (const area of ["policies", "privacy"]) assert.equal((await get(request, { params: Promise.resolve({ area }) })).status, 403);
  for (const operation of ["policies", "privacy-respond", "privacy-release"]) assert.equal((await post(request, { params: Promise.resolve({ operation }) })).status, 403);
  assert.equal(reads, 0); assert.equal(mutations, 0);
  arenaRole = "OWNER";
  assert.equal((await get(request, { params: Promise.resolve({ area: "privacy" }) })).status, 403);
  assert.equal((await post(request, { params: Promise.resolve({ operation: "policies" }) })).status, 403);
  systemRole = "ADMIN";
  assert.equal((await get(request, { params: Promise.resolve({ area: "privacy" }) })).status, 200);
  assert.equal((await post(request, { params: Promise.resolve({ operation: "policies" }) })).status, 200);
  assert.equal(reads, 1); assert.equal(mutations, 1);
});
