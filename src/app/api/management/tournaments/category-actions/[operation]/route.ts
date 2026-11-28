import {NextRequest,NextResponse} from "next/server";
import {requireArenaAccess} from "@/lib/backend/services/management-session";
import {canPerformPermission} from "@/lib/permissions";
import {allowedFrontendOrigin} from "@/lib/backend/origin-policy";
import {readBoundedJson,RequestBodyTooLargeError} from "@/lib/http/json-body";
import {categoryCompetitionPermissions,categoryCompetitionInputSchema,type CategoryCompetitionOperation} from "@/lib/backend/contracts/category-competition-actions";
import {executeCategoryCompetitionMutation} from "@/lib/backend/services/category-competition-mutations";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest,context:{params:Promise<{operation:string}>}){
 const headers={"Cache-Control":"private, no-store",Vary:"Cookie"},fail=(error:string,status:number)=>NextResponse.json({error},{status,headers});
 if(!allowedFrontendOrigin(request.headers.get("origin"),process.env.VX4_FRONTEND_ORIGINS))return fail("Origem não autorizada.",403);
 const auth=await requireArenaAccess(),raw=(await context.params).operation;
 if(!Object.hasOwn(categoryCompetitionPermissions,raw))return fail("Operação inválida.",404);
 const operation=raw as CategoryCompetitionOperation;
 if(!canPerformPermission(categoryCompetitionPermissions[operation],auth.arenaRole,auth.systemRole,auth.editPermissions))return fail("Sem permissão para alterar a categoria.",403);
 let input;try{input=categoryCompetitionInputSchema(operation).parse(await readBoundedJson(request,1024*1024));}catch(error){return fail("Dados inválidos.",error instanceof RequestBodyTooLargeError?413:400);}
 try{return NextResponse.json(await executeCategoryCompetitionMutation(operation,input),{headers});}catch{return fail("Não foi possível confirmar a alteração. Confira a categoria antes de tentar novamente.",500);}
}
