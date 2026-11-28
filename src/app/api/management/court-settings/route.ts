import {NextRequest,NextResponse} from "next/server";
import {requireArenaAccess} from "@/lib/backend/services/management-session";
import {canViewModule,canPerformPermission} from "@/lib/permissions";
import {resolveCourtConfiguration} from "@/lib/backend/services/court-settings-data";
export const dynamic='force-dynamic';
export async function GET(request:NextRequest){const auth=await requireArenaAccess();const headers={'Cache-Control':'private, no-store',Vary:'Cookie'};if(!canViewModule('calendar',auth.arenaRole,auth.systemRole,auth.viewPermissions)||!canPerformPermission('calendar:settings:manage',auth.arenaRole,auth.systemRole,auth.editPermissions))return NextResponse.json({error:'Sem permissão para configurar quadras.'},{status:403,headers});const includeSchedule=request.nextUrl.searchParams.toString()==='includeSchedule=true';if([...request.nextUrl.searchParams.keys()].length&&!includeSchedule)return NextResponse.json({error:'Parâmetros inválidos.'},{status:400,headers});const data=await resolveCourtConfiguration(auth.arenaId);if(includeSchedule)return NextResponse.json(data,{headers});
// Preserve the original strict response for frontends already running during deployment.
const {scheduleStartMinute,scheduleEndMinute,scheduleSlotMinutes,...arena}=data.arena;
return NextResponse.json({...data,arena},{headers});}
