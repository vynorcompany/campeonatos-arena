import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { readBackendContract } from "@/lib/backend/http-client";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
import { assistantHistorySchema } from "@/lib/backend/contracts/assistant";
export async function getAssistantHistory(arenaId: string, userId: string) {
    const origin = requiredBackendOrigin();
    return readBackendContract(origin, "/api/management/assistant", assistantHistorySchema, { cookie: (await managementCookieHeader()) ?? "" }, { timeoutMs: 60000 });
}
