import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { cookies } from "next/headers";
import { backendOrigin } from "@/lib/backend/http-client";
import { portalSupportQueries, portalOccupancySchema, bookingPaymentSummarySchema, legalArenaContextSchema, cancellationPolicySchema, ownPrivacyRequestsSchema, portalAliasSchema, ownChargeLinkSchema, type PortalSupportView } from "@/lib/backend/contracts/portal-support";
import type { z } from "zod";
async function remote<T>(view: PortalSupportView, input: Record<string, string>, schema: z.ZodType<T>) { const origin = requiredBackendOrigin(), parsed = portalSupportQueries[view].parse(input), token = (await cookies()).get("arena_player_session")?.value; const response = await fetch(new URL(`/api/portal/support/${view}?${new URLSearchParams(parsed)}`, backendOrigin(origin)), { headers: { Accept: "application/json", ...(token ? { cookie: `arena_player_session=${encodeURIComponent(token)}` } : {}) }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000) }); if (!response.ok)
    throw Error("Não foi possível consultar os dados do Portal."); return schema.parse(await response.json()); }
export async function getPortalOccupancy(arenaSlug: string, date?: string) { return remote("occupancy", { arenaSlug, ...(date ? { date } : {}) }, portalOccupancySchema); }
export async function getBookingPaymentSummary(arenaSlug: string, occurrenceId: string) { return remote("booking-payment", { arenaSlug, occurrenceId }, bookingPaymentSummarySchema); }
export async function getLegalArenaContext(arenaSlug: string) { return remote("legal", { arenaSlug }, legalArenaContextSchema); }
export async function getCancellationPolicy(arenaSlug: string) { return remote("cancellation", { arenaSlug }, cancellationPolicySchema); }
export async function getOwnPrivacyRequests(arenaSlug: string) { return remote("privacy-requests", { arenaSlug }, ownPrivacyRequestsSchema); }
export async function getPortalAlias(arenaSlug: string) { return (await remote("alias", { arenaSlug }, portalAliasSchema)).canonicalSlug; }
export async function getOwnChargeLink(arenaSlug: string, entryId: string) { return remote("charge-link", { arenaSlug, entryId }, ownChargeLinkSchema); }
