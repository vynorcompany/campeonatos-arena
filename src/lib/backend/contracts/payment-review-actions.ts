import{z}from"zod";
const id=z.string().trim().min(1).max(128);
export const paymentReviewInputs={checkout:z.object({recordId:id,confirmed:z.boolean()}).strict(),entry:z.object({recordId:id,paymentId:z.string().trim().min(1).max(120),confirmed:z.boolean()}).strict(),registration:z.object({recordId:id,confirmed:z.boolean()}).strict()}as const;
export type PaymentReviewOperation=keyof typeof paymentReviewInputs;
export const paymentReviewOutcomeSchema=z.object({result:z.object({ok:z.boolean(),error:z.string().max(1000).optional()}).strict(),paths:z.array(z.string().max(600).refine(p=>["/relatorios/pagamentos-online","/financeiro/contas-a-receber","/home"].includes(p)||/^\/torneios\/[A-Za-z0-9_-]+(?:\/inscricoes)?$/.test(p))).max(3)}).strict();
