import {NextRequest,NextResponse} from "next/server";
import {requireArenaAccess} from "@/lib/backend/services/management-session";
import {canPerformPermission} from "@/lib/permissions";
import {allowedFrontendOrigin} from "@/lib/backend/origin-policy";
import {readBoundedJson,RequestBodyTooLargeError} from "@/lib/http/json-body";
import {rankingMutationFields,rankingMutationInputSchema,type RankingMutationOperation} from "@/lib/backend/contracts/tournament-ranking-actions";
import {executeRankingMutation} from "@/lib/backend/services/tournament-ranking-mutations";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest,context:{params:Promise<{operation:string}>}){
 const headers={"Cache-Control":"private, no-store",Vary:"Cookie"},fail=(error:string,status:number)=>NextResponse.json({error},{status,headers});
 if(!allowedFrontendOrigin(request.headers.get("origin"),process.env.VX4_FRONTEND_ORIGINS))return fail("Origem não autorizada.",403);
 const auth=await requireArenaAccess(),raw=(await context.params).operation;
 if(!Object.hasOwn(rankingMutationFields,raw))return fail("Operação inválida.",404);
 const operation=raw as RankingMutationOperation;
 if(!canPerformPermission("tournaments:rankings",auth.arenaRole,auth.systemRole,auth.editPermissions))return fail("Sem permissão para alterar rankings.",403);
 let input;try{input=rankingMutationInputSchema(operation).parse(await readBoundedJson(request,256*1024));}catch(error){return fail("Dados inválidos.",error instanceof RequestBodyTooLargeError?413:400);}
 try{return NextResponse.json(await executeRankingMutation(operation,input),{headers});}catch{return fail("Não foi possível confirmar a alteração. Confira o ranking antes de tentar novamente.",500);}
}
