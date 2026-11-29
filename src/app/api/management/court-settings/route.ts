import { NextRequest, NextResponse } from "next/server";
import { requireArenaAccess } from "@/lib/backend/services/management-session";
import { canViewModule, canPerformPermission } from "@/lib/permissions";
import { resolveCourtConfiguration } from "@/lib/backend/services/court-settings-data";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireArenaAccess();
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  if (!canViewModule("calendar", auth.arenaRole, auth.systemRole, auth.viewPermissions) || !canPerformPermission("calendar:settings:manage", auth.arenaRole, auth.systemRole, auth.editPermissions)) {
    return NextResponse.json({ error: "Sem permissão para configurar quadras." }, { status: 403, headers });
  }
  const query = request.nextUrl.searchParams.toString();
  const includeControls = query === "includeSchedule=true&includeControls=true";
  const includeSchedule = query === "includeSchedule=true" || includeControls;
  if (query && !includeSchedule) return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400, headers });
  const resolved = await resolveCourtConfiguration(auth.arenaId);
  // Preserve both earlier strict contracts while the frontend and backend roll independently.
  const data = includeControls ? resolved : { ...resolved, courts: resolved.courts.map(({ reservationsEnabled, ...court }) => court) };
  if (includeSchedule) return NextResponse.json(data, { headers });
  const { scheduleStartMinute, scheduleEndMinute, scheduleSlotMinutes, ...arena } = data.arena;
  return NextResponse.json({ ...data, arena }, { headers });
}
