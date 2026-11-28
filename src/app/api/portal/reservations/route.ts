import { NextRequest, NextResponse } from "next/server";
import { portalReservationsQuerySchema } from "@/lib/backend/contracts/portal-reservations";
import { resolvePortalReservations } from "@/lib/backend/services/portal-reservations";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  const params = request.nextUrl.searchParams;
  const input = portalReservationsQuerySchema.safeParse(Object.fromEntries(params));
  if (!input.success || [...params.keys()].some(key => params.getAll(key).length !== 1)) return NextResponse.json({ error: "Filtros inválidos." }, { status: 400, headers });
  try {
    const result = await resolvePortalReservations(input.data.arenaSlug);
    return result.authenticated ? NextResponse.json(result.data, { headers }) : NextResponse.json({ error: "Entre na sua conta para consultar as reservas." }, { status: 401, headers });
  } catch { return NextResponse.json({ error: "Não foi possível consultar as reservas." }, { status: 503, headers }); }
}
