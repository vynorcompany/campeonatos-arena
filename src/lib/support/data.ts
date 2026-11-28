import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { readBackendContract } from "@/lib/backend/http-client";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
import { supportWorkspaceSchema, agencySupportWorkspaceSchema } from "@/lib/backend/contracts/support";
export async function getSupportWorkspace(arenaId: string) {
    const origin = requiredBackendOrigin();
    const data = await readBackendContract(origin, "/api/management/support", supportWorkspaceSchema, { cookie: (await managementCookieHeader()) ?? "" }, { timeoutMs: 60000 });
    return { tickets: data.tickets.map(ticket => ({ ...ticket, updatedAt: new Date(ticket.updatedAt) })) };
}
export async function getAgencySupportWorkspace() {
    const origin = requiredBackendOrigin();
    return readBackendContract(origin, "/api/management/support/agency", agencySupportWorkspaceSchema, { cookie: (await managementCookieHeader()) ?? "" }, { timeoutMs: 60000 });
}
