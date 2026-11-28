import "server-only";
import { getPublicPlayerAuth } from "./player-session";
import { withArenaTransaction } from "@/lib/rls";
import { instantToArenaWallClock } from "@/lib/calendar/arena-wall-clock";
import { portalReservationsSchema } from "../contracts/portal-reservations";

export async function resolvePortalReservations(arenaSlug: string) {
  const auth = await getPublicPlayerAuth(arenaSlug);
  if (!auth) return { authenticated: false, data: [] };
  const rows = await withArenaTransaction(auth.arenaId, tx => tx.scheduleOccurrence.findMany({
    where: { arenaId: auth.arenaId, startsAt: { gt: instantToArenaWallClock(new Date()) }, status: { in: ["SCHEDULED", "CONFIRMED", "PENDING", "PENDING_CONFIRMATION", "PENDING_PAYMENT"] }, OR: [{ responsiblePlayerId: auth.playerId }, { participants: { some: { playerId: auth.playerId } } }] },
    select: { id: true, title: true, startsAt: true, status: true, responsiblePlayerId: true, sourceType: true, teacherId: true, bookingTypeName: true, arena: { select: { checkinEnabled: true } }, occurrenceCourts: { select: { court: { select: { name: true } } } } },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }], take: 100,
  }));
  const data = rows.map(row => {
    const own = row.responsiblePlayerId === auth.playerId;
    const booking = !row.teacherId && !["aula", "aula fixa"].includes(row.bookingTypeName.toLowerCase()) && ["BOOKING", "COURT_BOOKING", "ONLINE_BOOKING"].includes(row.sourceType);
    return { id: row.id, title: row.title, courtName: row.occurrenceCourts.map(entry => entry.court.name).join(" · ") || "Quadra a definir", when: new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(row.startsAt), status: ["SCHEDULED", "CONFIRMED"].includes(row.status) ? "Confirmada" : row.status === "PENDING_PAYMENT" ? "Aguardando pagamento" : "Aguardando confirmação", canShareGame: own && booking && row.arena.checkinEnabled && row.status === "SCHEDULED", canCancel: own && booking };
  });
  return { authenticated: true, data: portalReservationsSchema.parse(data) };
}
