import type { ArenaTransaction } from "@/lib/rls";
import { instantToArenaWallClock } from "./arena-wall-clock";

// Cancels only this occurrence. Money and provider charges remain for the club to reconcile.
export async function cancelOwnedPortalBooking(tx: ArenaTransaction, input: { arenaId: string; playerId: string; playerName: string; occurrenceId: string }) {
  await tx.$queryRaw`SELECT id FROM "ScheduleOccurrence" WHERE id=${input.occurrenceId} AND "arenaId"=${input.arenaId} FOR UPDATE`;
  const result = await tx.scheduleOccurrence.updateMany({
    where: { id: input.occurrenceId, arenaId: input.arenaId, responsiblePlayerId: input.playerId, startsAt: { gt: instantToArenaWallClock(new Date()) }, status: { in: ["SCHEDULED", "CONFIRMED", "PENDING", "PENDING_CONFIRMATION", "PENDING_PAYMENT"] }, sourceType: { in: ["BOOKING", "COURT_BOOKING", "ONLINE_BOOKING"] }, teacherId: null, NOT: { bookingTypeName: { in: ["aula", "aula fixa"], mode: "insensitive" } } },
    data: { status: "CANCELED" },
  });
  if (!result.count) throw Error("Somente o responsável pode cancelar uma reserva futura ativa.");
  await tx.auditEvent.create({ data: { arenaId: input.arenaId, actorId: input.playerId, actorName: input.playerName, action: "booking.canceled", entityId: input.occurrenceId, details: { source: "PORTAL", financialRecordsPreserved: true, singleOccurrence: true } } });
}
