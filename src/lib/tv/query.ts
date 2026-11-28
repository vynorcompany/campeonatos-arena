import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { tvWorkspaceSchema, type TvView } from "@/lib/backend/contracts/tv";
import { readBackendContract } from "@/lib/backend/http-client";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
export async function getTvWorkspace(arenaId: string, view: TvView) {
    const origin = requiredBackendOrigin();
    return readBackendContract(origin, `/api/management/tv?view=${view}`, tvWorkspaceSchema, { cookie: (await managementCookieHeader()) ?? "" }, { timeoutMs: 60000 });
}
