import {z} from 'zod';
const amount=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const payslipDraftSchema=z.object({
 employeeName:z.string().max(150),referenceMonth:z.union([z.literal(''),z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/)]),
 grossCents:amount,netCents:amount,warnings:z.array(z.string().max(1000)).max(10),
 amounts:z.object({fixedSalaryCents:amount,monthlyMinutes:amount,overtimeMinutes:amount,overtimePercentage:z.number().finite().nonnegative(),nightMinutes:amount.optional(),nightOvertimeMinutes:amount.optional(),nightPercentage:z.number().finite().nonnegative().optional(),nightHourMinutes:z.number().finite().positive().optional(),bonusCents:amount,benefitsCents:amount,discountCents:amount,advanceCents:amount}).strict(),
}).strict();
export const payslipPreviewOutcomeSchema=z.object({draft:payslipDraftSchema.optional(),error:z.string().min(1).max(500).optional()}).strict().refine(value=>Boolean(value.draft)!==Boolean(value.error));
export type PayslipPreviewOutcome=z.infer<typeof payslipPreviewOutcomeSchema>;
