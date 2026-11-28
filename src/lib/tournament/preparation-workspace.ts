import 'server-only';
import {readBackendContract} from '@/lib/backend/http-client';
import {managementCookieHeader} from '@/lib/backend/management-context-client';
import {tournamentPreparationQuerySchema,tournamentPairsWorkspaceSchema,tournamentGroupsWorkspaceSchema} from '@/lib/backend/contracts/tournament-preparation';

async function preparationRequest(view:'pairs'|'groups',tournamentId?:string) {
 const origin=process.env.VX4_BACKEND_ORIGIN;
 if(!origin)throw new Error('Backend de eventos indisponível.');
 const query=tournamentPreparationQuerySchema.parse({view,...(tournamentId?{tournamentId}:{})});
 const search=new URLSearchParams({view:query.view});
 if(query.tournamentId)search.set('tournamentId',query.tournamentId);
 return {origin,path:`/api/management/tournaments/preparation?${search}`,session:{cookie:await managementCookieHeader()??''}};
}
export async function getTournamentPairsWorkspace(tournamentId?:string) {
 const {origin,path,session}=await preparationRequest('pairs',tournamentId);
 return readBackendContract(origin,path,tournamentPairsWorkspaceSchema,session);
}
export async function getTournamentGroupsWorkspace(tournamentId?:string) {
 const {origin,path,session}=await preparationRequest('groups',tournamentId);
 return readBackendContract(origin,path,tournamentGroupsWorkspaceSchema,session);
}
