"use server";
import { runPortalAccountMutation } from "@/lib/portal/account-mutation";

type PaymentResult = { ok: true; checkoutUrl: string } | { ok: false; error: string };
export async function startPublicFinancialEntryPaymentAction(form: FormData): Promise<PaymentResult> {
  const result = await runPortalAccountMutation("payment", form);
  if ("checkoutUrl" in result) return { ok: true, checkoutUrl: result.checkoutUrl };
  return { ok: false, error: "error" in result && result.error ? result.error : "Não foi possível abrir o pagamento." };
}
