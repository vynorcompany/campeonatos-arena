import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { isCourtSlotAvailable } from "../src/lib/calendar/court-slot-availability";

const url = process.env.ARENA_GOAL_TEST_DATABASE_URL ?? "";
const enabled = /^postgresql:\/\/postgres@127\.0\.0\.1:55433\/arena_goal(?:\?|$)/.test(url);

test("court controls preserve bookings, audit transitions and reject foreign courts without changing weekly rules", { skip: !enabled }, async () => {
  const db = new PrismaClient({ datasources: { db: { url } } });
  const rollback = new Error("rollback own court control fixture");
  try {
    await assert.rejects(db.$transaction(async tx => {
      const arena = await tx.arena.create({ data: { name: "Court controls", slug: "court-controls-" + randomUUID(), createdById: "goal-test" } });
      const foreign = await tx.arena.create({ data: { name: "Foreign controls", slug: "court-controls-" + randomUUID(), createdById: "goal-test" } });
      const court = await tx.court.create({ data: { arenaId: arena.id, name: "Own court", weeklyRules: { create: { weekday: 1, startsAtMinute: 420, endsAtMinute: 1380, available: true, priceCents: 3000 } } } });
      const other = await tx.court.create({ data: { arenaId: foreign.id, name: "Foreign court" } });
      const startsAt = new Date("2040-01-02T12:00:00Z"), endsAt = new Date("2040-01-02T13:00:00Z");
      const occurrence = await tx.scheduleOccurrence.create({ data: { arenaId: arena.id, sourceType: "BOOKING", title: "Preserved", startsAt, endsAt, status: "SCHEDULED", occurrenceCourts: { create: { courtId: court.id } } } });
      const exported: Record<string, Function> = {};
      let allowed = true;
      const modules: Record<string, unknown> = {
        "server-only": {}, "zod": { z }, "@/lib/arena-database": {},
        "@/lib/auth/guards": { requirePermission: async (permission: string) => { assert.equal(permission, "calendar:settings:manage"); if (!allowed) throw new Error("denied"); return { arenaId: arena.id, userId: "goal-test", userName: "Fixture" }; } },
        "@/lib/rls": { withArenaTransaction: async (arenaId: string, fn: Function) => { assert.equal(arenaId, arena.id); return fn(tx); } },
        "@/lib/calendar/inputs": {}, "@/lib/scheduling/copy-weekly-rule": {}, "@/lib/scheduling/weekly-rule": {}, "@/lib/actions/calendar/shared": {},
      };
      vm.runInNewContext(ts.transpileModule(readFileSync("src/lib/backend/services/court-settings-actions.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: exported, FormData, require: (name: string) => { assert.ok(name in modules, name); return modules[name]; } });
      const set = (control: string, value: string, id = court.id) => { const form = new FormData(); form.set("courtId", id); form.set("control", control); form.set("enabled", value); return exported.updateCourtStateAction(form); };
      await set("reservationsEnabled", "false");
      assert.equal((await tx.court.findUniqueOrThrow({ where: { id: court.id } })).active, true);
      assert.equal(await isCourtSlotAvailable(tx as never, arena.id, court.id, endsAt, new Date(endsAt.getTime() + 3600000)), false);
      await set("reservationsEnabled", "false"); // Retried desired state must not invert it.
      assert.equal(await tx.auditEvent.count({ where: { arenaId: arena.id, action: "court.availability.updated" } }), 1);
      await set("reservationsEnabled", "true");
      assert.equal(await isCourtSlotAvailable(tx as never, arena.id, court.id, endsAt, new Date(endsAt.getTime() + 3600000)), true);
      await set("active", "false");
      assert.equal(await isCourtSlotAvailable(tx as never, arena.id, court.id, endsAt, new Date(endsAt.getTime() + 3600000)), false);
      assert.equal(await tx.scheduleOccurrence.count({ where: { id: occurrence.id, status: "SCHEDULED", startsAt, endsAt } }), 1);
      assert.equal(await tx.courtWeeklyRule.count({ where: { courtId: court.id } }), 1);
      await assert.rejects(set("active", "false", other.id), /Quadra não encontrada/);
      assert.equal((await tx.court.findUniqueOrThrow({ where: { id: other.id } })).active, true);
      await assert.rejects(set("name", "false"), /Controle de quadra inválido/);
      await assert.rejects(set("active", "on"), /Controle de quadra inválido/);
      allowed = false;
      await assert.rejects(set("active", "true"), /denied/);
      assert.equal(await tx.auditEvent.count({ where: { arenaId: arena.id, action: "court.availability.updated" } }), 3);
      throw rollback;
    }, { timeout: 30000 }), error => error === rollback);
  } finally { await db.$disconnect(); }
});
