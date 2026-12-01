import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error deployment module
import { assessRetention } from '../services/recovery/retention-assessment.mjs';
const now = Date.parse('2026-12-01T12:00:00Z'), day = 86400000;
function point(id: string, age: number, extra = {}) { return { id, completedAt: new Date(now - age * day).toISOString(), authenticated: true, ...extra }; }
test('keeps all seven-day points and reduces older points by period without deleting', () => {
  const points = [point('current', 0), point('recent-1', 2), point('recent-2', 2.1), point('daily-a', 10), point('daily-b', 10.1), point('weekly-a', 40), point('weekly-b', 40.1), point('old', 400), point('held', 500, { hold: true })];
  const result = assessRetention({ points, catalogComplete: true, activePointId: 'current', now });
  for (const id of ['current', 'recent-1', 'recent-2', 'daily-a', 'weekly-a', 'held']) assert.ok(result.keep.includes(id));
  for (const id of ['daily-b', 'weekly-b', 'old']) assert.ok(result.eligiblePoints.includes(id));
  assert.equal(result.deletionAuthorized, false);
});
test('fails closed for incomplete catalogs, invalid points or a shorter recent window', () => {
  const points = [point('current', 0)];
  assert.throws(() => assessRetention({ points, catalogComplete: false, activePointId: 'current', now }), /complete/);
  assert.throws(() => assessRetention({ points: [point('current', 0, { authenticated: false })], catalogComplete: true, activePointId: 'current', now }), /unauthenticated/);
  assert.throws(() => assessRetention({ points, catalogComplete: true, activePointId: 'missing', now }), /missing/);
  assert.throws(() => assessRetention({ points, catalogComplete: true, activePointId: 'current', now, policy: { fullDays: 6, dailyDays: 30, weeklyDays: 84, monthlyDays: 365 } }), /policy/);
});
