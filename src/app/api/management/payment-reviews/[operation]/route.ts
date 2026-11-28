import{NextRequest,NextResponse}from"next/server";
import{requireArenaAccess}from"@/lib/backend/services/management-session";
import{canPerformPermission}from"@/lib/permissions";
import{allowedFrontendOrigin}from"@/lib/backend/origin-policy";
import{readBoundedJson,RequestBodyTooLargeError}from"@/lib/http/json-body";
import{paymentReviewInputs,type PaymentReviewOperation}from"@/lib/backend/contracts/payment-review-actions";
import{executePaymentReviewMutation}from"@/lib/backend/services/payment-review-mutations";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest,context:{params:Promise<{operation:string}>}){
 const headers={"Cache-Control":"private, no-store",Vary:"Cookie"},fail=(error:string,status:number)=>NextResponse.json({error},{status,headers});
 if(!allowedFrontendOrigin(request.headers.get("origin"),process.env.VX4_FRONTEND_ORIGINS))return fail("Origem não autorizada.",403);
 const auth=await requireArenaAccess(),raw=(await context.params).operation;if(!Object.hasOwn(paymentReviewInputs,raw))return fail("Operação inválida.",404);const operation=raw as PaymentReviewOperation;
 if(!canPerformPermission(operation==="registration"?"tournaments:manage":"finance:receivable:settle",auth.arenaRole,auth.systemRole,auth.editPermissions))return fail("Sem permissão para conferir este pagamento.",403);
 let input;try{input=paymentReviewInputs[operation].parse(await readBoundedJson(request,8192));}catch(error){return fail("Dados inválidos.",error instanceof RequestBodyTooLargeError?413:400);}
 try{return NextResponse.json(await executePaymentReviewMutation(operation,input),{headers});}catch{return fail("Não foi possível confirmar a conferência. Atualize a página antes de tentar novamente.",500);}
}
