import"server-only";
import * as actions from"./online-payment-review-actions";
import{paymentReviewInputs,paymentReviewOutcomeSchema,type PaymentReviewOperation}from"../contracts/payment-review-actions";
const expected=new Set(["Confirme a conferência do estorno antes de liberar outra tentativa.", "Confirme o estorno antes de cancelar a inscrição em análise.", "Confirme o estorno e selecione um pagamento válido.", "Esta inscrição já foi alterada. Atualize a página.", "Este lançamento já foi alterado. Atualize a página.", "Este pagamento já foi alterado. Atualize a página.", "Inscrição em análise não encontrada nesta arena.", "Lançamento em análise não encontrado nesta arena.", "Não foi possível conferir o pagamento no Mercado Pago. Tente novamente.", "O Mercado Pago ainda não confirma estorno integral ou cancelamento. A cobrança permanece em análise.", "O Mercado Pago ainda não confirma estorno integral ou cancelamento. A inscrição permanece em análise.", "O Mercado Pago ainda não confirma estorno integral ou cancelamento. O lançamento permanece em análise.", "Pagamento em análise não encontrado nesta arena."]);
export async function executePaymentReviewMutation(operation:PaymentReviewOperation,input:unknown){
 const data=paymentReviewInputs[operation].parse(input),paths:string[]=[];
 const effects={revalidatePath:(path:string):undefined=>{paths.push(path);return undefined;}};
 const result=operation==="entry"?await actions.releaseReviewedFinancialEntryAction(data.recordId,paymentReviewInputs.entry.parse(input).paymentId,data.confirmed,effects):operation==="checkout"?await actions.releaseReviewedCheckoutAction(data.recordId,data.confirmed,effects):await actions.cancelReviewedRegistrationAction(data.recordId,data.confirmed,effects);
 return paymentReviewOutcomeSchema.parse({result:{ok:result.ok,...(result.error?{error:expected.has(result.error)?result.error:"Não foi possível confirmar a conferência. Atualize a página antes de tentar novamente."}:{})},paths});
}
