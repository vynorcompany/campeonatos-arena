import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { readFileSync } from "node:fs";
import { portalReservationsSchema } from "../src/lib/backend/contracts/portal-reservations";
function load(path: string, deps: Record<string, unknown>) {
  const exports: any = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, Date, Intl, Error, require: (key: string) => { if (!(key in deps)) throw Error(`Missing ${key}`); return deps[key]; } });
  return exports;
}
test("future reservation reads use only the authenticated arena/player and a bounded projection", async () => {
  let auth: any = { arenaId: "own-arena", playerId: "owner" }, calls = 0;
  const query: any[] = [];
  const row = { id: "reservation", title: "Jogo", startsAt: new Date("2035-03-04T10:00:00Z"), status: "SCHEDULED", responsiblePlayerId: "owner", sourceType: "ONLINE_BOOKING", teacherId: null, bookingTypeName: "Reserva", arena: { checkinEnabled: true }, occurrenceCourts: [{ court: { name: "Quadra" } }] };
  const service = load("src/lib/backend/services/portal-reservations.ts", { "server-only": {}, "./player-session": { getPublicPlayerAuth: async () => auth }, "@/lib/rls": { withArenaTransaction: async (arena: string, fn: any) => { calls++; assert.equal(arena, "own-arena"); return fn({ scheduleOccurrence: { findMany: async (q: any) => { query.push(q); return [row]; } } }); } }, "@/lib/calendar/arena-wall-clock": { instantToArenaWallClock: (d: Date) => d }, "../contracts/portal-reservations": { portalReservationsSchema } });
  const result = await service.resolvePortalReservations("arena");
  assert.equal(result.data[0].canCancel, true); assert.equal(result.data[0].canShareGame, true);
  assert.equal(query[0].where.arenaId, "own-arena"); assert.equal(query[0].where.OR[0].responsiblePlayerId, "owner"); assert.equal(query[0].where.OR[1].participants.some.playerId, "owner"); assert.equal(query[0].take, 100); assert.ok(query[0].where.startsAt.gt instanceof Date);
  assert.equal(query[0].select.participants, undefined); assert.equal(query[0].select.notes, undefined);
  row.responsiblePlayerId = "someone-else";
  const participant = await service.resolvePortalReservations("arena"); assert.equal(participant.data[0].canCancel, false); assert.equal(participant.data[0].canShareGame, false);
  auth = null; assert.equal((await service.resolvePortalReservations("arena")).authenticated, false); assert.equal(calls, 2);
});
test("cancellation is one future owned occurrence, atomically audited, without altering money or series", async () => {
  const writes: any[] = []; let count = 1;
  const helper = load("src/lib/calendar/portal-booking-cancellation.ts", { "./arena-wall-clock": { instantToArenaWallClock: (d: Date) => d } });
  const tx = { $queryRaw: async (...args: any[]) => writes.push(["lock", args]), scheduleOccurrence: { updateMany: async (q: any) => { writes.push(["update", q]); return { count }; } }, auditEvent: { create: async (q: any) => writes.push(["audit", q]) } };
  const input = { arenaId: "arena", playerId: "player", playerName: "Atleta", occurrenceId: "one" };
  await helper.cancelOwnedPortalBooking(tx, input);
  const where = writes[1][1].where;
  assert.equal(writes[0][0], "lock"); assert.equal(where.id, "one"); assert.equal(where.arenaId, "arena"); assert.equal(where.responsiblePlayerId, "player"); assert.ok(where.startsAt.gt instanceof Date); assert.equal(where.teacherId, null); assert.equal(where.bookingSeriesId, undefined);
  assert.equal(writes[2][1].data.actorId, "player"); assert.equal(writes[2][1].data.details.financialRecordsPreserved, true);
  count = 0; writes.length = 0;
  await assert.rejects(helper.cancelOwnedPortalBooking(tx, input), /Somente o responsável/); assert.equal(writes.length, 2);
});
test("reservation transport rejects extra private fields", () => {
  const value = { id: "r", title: "Jogo", courtName: "Quadra", when: "04/03", status: "Confirmada", canShareGame: true, canCancel: true };
  assert.equal(portalReservationsSchema.safeParse([value]).success, true);
  assert.equal(portalReservationsSchema.safeParse([{ ...value, accessToken: "secret" }]).success, false);
});
