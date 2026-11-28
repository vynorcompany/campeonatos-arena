import"server-only";
import{headers}from"next/headers";
import{revalidatePath}from"next/cache";
import{managementCookieHeader}from"@/lib/backend/management-context-client";
import{backendOrigin}from"@/lib/backend/http-client";
import{paymentReviewInputs,paymentReviewOutcomeSchema,type PaymentReviewOperation}from"@/lib/backend/contracts/payment-review-actions";
export async function runPaymentReviewMutation(operation:PaymentReviewOperation,input:unknown):Promise<{ok:boolean;error?:string}>{
 let result;try{
  const data=paymentReviewInputs[operation].parse(input),origin=process.env.VX4_BACKEND_ORIGIN;if(!origin)throw Error("Backend required");
  const cookie=await managementCookieHeader(),requestOrigin=(await headers()).get("origin");
  const response=await fetch(new URL(`/api/management/payment-reviews/${operation}`,backendOrigin(origin)),{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",...(cookie?{cookie}:{}),...(requestOrigin?{origin:requestOrigin}:{})},body:JSON.stringify(data),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(90000)});
  if(!response.ok)throw Error("Uncertain review");result=paymentReviewOutcomeSchema.parse(await response.json());
 }catch{return{ok:false,error:"Não foi possível confirmar a conferência. Atualize a página antes de tentar novamente."};}
 for(const path of result.paths)revalidatePath(path);return result.result;
}
