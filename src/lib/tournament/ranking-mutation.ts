import "server-only";
import {headers} from "next/headers";
import {revalidatePath} from "next/cache";
import {refreshTournamentRoutes} from "./revalidation";
import {managementCookieHeader} from "@/lib/backend/management-context-client";
import {backendOrigin} from "@/lib/backend/http-client";
import {rankingMutationPayload,rankingMutationOutcomeSchema,type RankingMutationOperation} from "@/lib/backend/contracts/tournament-ranking-actions";
const uncertain="Não foi possível confirmar a alteração. Confira o ranking antes de tentar novamente.";
export async function runRankingMutation(operation:RankingMutationOperation,form:FormData){
 let result;
 try{
  const fields=rankingMutationPayload(operation,form),origin=process.env.VX4_BACKEND_ORIGIN;
  if(!origin)throw Error(uncertain);
  const cookie=await managementCookieHeader(),requestOrigin=(await headers()).get("origin");
  const response=await fetch(new URL(`/api/management/tournaments/ranking-actions/${operation}`,backendOrigin(origin)),{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",...(cookie?{cookie}:{}),...(requestOrigin?{origin:requestOrigin}:{})},body:JSON.stringify(fields),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(90000)});
  if(!response.ok)throw Error(uncertain);result=rankingMutationOutcomeSchema.parse(await response.json());
 }catch{return{rankingId:null,state:{error:uncertain,success:null},refresh:false,paths:[]};}
 if(result.refresh)refreshTournamentRoutes();for(const path of result.paths)revalidatePath(path);
 return result;
}
