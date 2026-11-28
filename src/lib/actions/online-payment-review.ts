"use server";
import{runPaymentReviewMutation}from"@/lib/finance/payment-review-mutation";
export async function releaseReviewedCheckoutAction(recordId:string,confirmed:boolean){return runPaymentReviewMutation("checkout",{recordId,confirmed});}
export async function releaseReviewedFinancialEntryAction(recordId:string,paymentId:string,confirmed:boolean){return runPaymentReviewMutation("entry",{recordId,paymentId,confirmed});}
export async function cancelReviewedRegistrationAction(recordId:string,confirmed:boolean){return runPaymentReviewMutation("registration",{recordId,confirmed});}
