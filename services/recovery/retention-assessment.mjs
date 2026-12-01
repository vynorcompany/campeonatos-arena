const DAY = 24 * 60 * 60 * 1000;

// Assessment only: no storage calls and no deletion. Points and their manifests
// must first be authenticated and the catalog must cover the entire namespace.
export function assessRetention({ points, catalogComplete, activePointId, now = Date.now(), policy = { fullDays: 7, dailyDays: 30, weeklyDays: 84, monthlyDays: 365 } }) {
  if (catalogComplete !== true || !Array.isArray(points) || !points.length || typeof activePointId !== 'string' || !activePointId || !Number.isFinite(now)) throw new Error('A complete authenticated catalog and active point are required.');
  const { fullDays, dailyDays, weeklyDays, monthlyDays } = policy || {};
  if (![fullDays, dailyDays, weeklyDays, monthlyDays].every(Number.isSafeInteger) || fullDays < 7 || dailyDays < fullDays || weeklyDays < dailyDays || monthlyDays < weeklyDays) throw new Error('Invalid recovery retention policy.');
  const seen = new Set();
  const ordered = points.map((point) => {
    const at = typeof point?.completedAt === 'string' ? Date.parse(point.completedAt) : NaN;
    if (!point || typeof point.id !== 'string' || !point.id || seen.has(point.id) || point.authenticated !== true || !Number.isFinite(at) || at > now) throw new Error('Invalid or unauthenticated recovery point.');
    seen.add(point.id); return { ...point, at };
  }).sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
  if (!seen.has(activePointId)) throw new Error('Active recovery point is missing.');
  const keep = new Set([activePointId]), days = new Set(), weeks = new Set(), months = new Set();
  for (const point of ordered) {
    const age = now - point.at, date = new Date(point.at);
    if (point.hold === true || age <= fullDays * DAY) { keep.add(point.id); continue; }
    if (age <= dailyDays * DAY) {
      const bucket = date.toISOString().slice(0, 10);
      if (!days.has(bucket)) { days.add(bucket); keep.add(point.id); }
    } else if (age <= weeklyDays * DAY) {
      const dayOfWeek = (date.getUTCDay() + 6) % 7;
      const monday = Math.floor(point.at / DAY) - dayOfWeek;
      if (!weeks.has(monday)) { weeks.add(monday); keep.add(point.id); }
    } else if (age <= monthlyDays * DAY) {
      const bucket = date.toISOString().slice(0, 7);
      if (!months.has(bucket)) { months.add(bucket); keep.add(point.id); }
    }
  }
  return { keep: ordered.filter((p) => keep.has(p.id)).map((p) => p.id), eligiblePoints: ordered.filter((p) => !keep.has(p.id)).map((p) => p.id), policy: { fullDays, dailyDays, weeklyDays, monthlyDays }, deletionAuthorized: false };
}
