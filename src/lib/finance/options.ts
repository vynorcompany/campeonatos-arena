import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { readBackendContract } from "@/lib/backend/http-client";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
import { financialOperationsOptionsSchema, portalPaymentOptionsSchema, comandaWhatsappOptionsSchema } from "@/lib/backend/contracts/financial-options";
export async function getFinancialOperationsOptions(arenaId: string) { const origin = requiredBackendOrigin(); return readBackendContract(origin, "/api/management/finance/options/operations", financialOperationsOptionsSchema, { cookie: (await managementCookieHeader()) ?? "" }); }
export async function getPortalPaymentOptions(arenaId: string) { const origin = requiredBackendOrigin(); return readBackendContract(origin, "/api/management/finance/options/portal", portalPaymentOptionsSchema, { cookie: (await managementCookieHeader()) ?? "" }); }
export async function getComandaWhatsappOptions(arenaId: string) { const origin = requiredBackendOrigin(); return readBackendContract(origin, "/api/management/finance/options/whatsapp", comandaWhatsappOptionsSchema, { cookie: (await managementCookieHeader()) ?? "" }); }
