import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
import { readBackendContract } from "@/lib/backend/http-client";
import { managementUtilitySchemas, accessUnavailableSchema, printerTestSchema, type ManagementUtilityView } from "@/lib/backend/contracts/management-utilities";
async function readUtility(view: ManagementUtilityView) {
    try {
        const origin = requiredBackendOrigin();
        return await readBackendContract<unknown>(origin, `/api/management/utilities/${view}`, managementUtilitySchemas[view], { cookie: await managementCookieHeader() ?? "" });
    }
    catch {
        throw new Error("Não foi possível consultar as informações da arena.");
    }
}
export async function getAccessUnavailable() { return accessUnavailableSchema.parse(await readUtility("access")); }
export async function getPrinterTest() { return printerTestSchema.parse(await readUtility("printer")); }
