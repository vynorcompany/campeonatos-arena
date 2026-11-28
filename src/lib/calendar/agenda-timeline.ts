type TimelineOccurrence = { id: string; startsAtMinute: number; endsAtMinute: number; occurrenceCourts: { courtId: string }[] };

/** Available cells follow the arena interval; reservations use their actual boundaries. */
export function buildAgendaTimeline<T extends TimelineOccurrence>(courtIds: string[], occurrences: T[], start: number, end: number, interval: number, availabilityBoundaries: Record<string, number[]> = {}) {
  if (!Number.isInteger(interval) || interval < 1 || end <= start) throw new Error("Intervalo da grade inválido.");
  const entries = new Map<string, { startsAtMinute: number; endsAtMinute: number; occurrence?: T }>();
  const starts = new Set<number>();
  for (const courtId of courtIds) {
    const bookings = occurrences.filter(item => item.occurrenceCourts.some(court => court.courtId === courtId) && item.startsAtMinute < end && item.endsAtMinute > start).sort((a,b) => a.startsAtMinute - b.startsAtMinute);
    const boundaries = new Set<number>([start, end]);
    for (let minute = start; minute < end; minute += interval) boundaries.add(minute);
    for (const minute of availabilityBoundaries[courtId] ?? []) if (minute > start && minute < end) boundaries.add(minute);
    for (const item of bookings) { boundaries.add(Math.max(start, item.startsAtMinute)); boundaries.add(Math.min(end, item.endsAtMinute)); }
    const ordered = [...boundaries].sort((a,b) => a-b);
    for (let index = 0; index < ordered.length - 1; index++) {
      const minute = ordered[index];
      const booking = bookings.find(item => item.startsAtMinute <= minute && item.endsAtMinute > minute);
      if (booking && minute !== Math.max(start, booking.startsAtMinute)) continue;
      const finish = booking ? Math.min(end, booking.endsAtMinute) : ordered[index+1];
      entries.set(`${courtId}:${minute}`, { startsAtMinute: minute, endsAtMinute: finish, occurrence: booking }); starts.add(minute);
    }
  }
  const hours: number[] = [];
  for (let minute = Math.ceil(start / 60) * 60; minute < end; minute += 60) hours.push(minute);
  return { entries, starts: [...starts].sort((a,b) => a-b), hours };
}
