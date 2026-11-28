import "server-only";
import { cookies } from "next/headers";
import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import { backendOrigin } from "@/lib/backend/http-client";
import { portalReservationsSchema } from "@/lib/backend/contracts/portal-reservations";
export async function getPortalReservations(arenaSlug: string) {
  const token = (await cookies()).get("arena_player_session")?.value;
  const response = await fetch(new URL(`/api/portal/reservations?${new URLSearchParams({ arenaSlug })}`, backendOrigin(requiredBackendOrigin())), { headers: { Accept: "application/json", ...(token ? { cookie: `arena_player_session=${encodeURIComponent(token)}` } : {}) }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000) });
  if (response.status === 401) return [];
  if (!response.ok) throw Error("Não foi possível consultar as reservas.");
  return portalReservationsSchema.parse(await response.json());
}
