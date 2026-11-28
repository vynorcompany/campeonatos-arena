import "server-only";
import {headers} from "next/headers";
import {revalidatePath} from "next/cache";
import {managementCookieHeader} from "@/lib/backend/management-context-client";
import {backendOrigin} from "@/lib/backend/http-client";
import {categoryCompetitionPayload,categoryCompetitionInputSchema,categoryCompetitionOutcomeSchema,type CategoryCompetitionFormOperation,type CategoryCompetitionOperation} from "@/lib/backend/contracts/category-competition-actions";
export async function runCategoryCompetitionMutation(operation:CategoryCompetitionOperation,input:FormData|unknown){
 let result;try{
  const fields=input instanceof FormData?categoryCompetitionPayload(operation as CategoryCompetitionFormOperation,input):categoryCompetitionInputSchema(operation).parse(input),origin=process.env.VX4_BACKEND_ORIGIN;
  if(!origin)throw Error("Backend required");
  const cookie=await managementCookieHeader(),requestOrigin=(await headers()).get("origin");
  const response=await fetch(new URL(`/api/management/tournaments/category-actions/${operation}`,backendOrigin(origin)),{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",...(cookie?{cookie}:{}),...(requestOrigin?{origin:requestOrigin}:{})},body:JSON.stringify(fields),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(90000)});
  if(!response.ok)throw Error("Uncertain mutation");result=categoryCompetitionOutcomeSchema.parse(await response.json());
 }catch{return{state:{error:"Não foi possível confirmar a alteração. Confira a categoria antes de tentar novamente.",success:false},refresh:false,paths:[]};}
 if(result.refresh){for(const path of ["/torneios","/tournaments","/torneios/rankings","/jogos","/matches"])revalidatePath(path);revalidatePath("/classificacao/[arenaSlug]","page");}
 for(const item of result.paths)revalidatePath(item.path,item.type);
 return result;
}
