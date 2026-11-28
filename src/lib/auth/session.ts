import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import { cache } from "react";
import { redirect } from "next/navigation";
import { readManagementContext } from "@/lib/backend/management-context-client";
import type { ManagementAuthContext } from "@/lib/backend/contracts/management-context";
export type AuthContext = ManagementAuthContext;
const cachePerRequest: typeof cache = typeof cache === "function" ? cache : (callback => callback);
const remoteArenaContext = cachePerRequest((origin: string) => readManagementContext(origin, true));
export const getAuthContext = cachePerRequest(async (): Promise<AuthContext | null> => {
    return (await readManagementContext(requiredBackendOrigin())).auth;
});
export async function requireAuth() {
    const auth = await getAuthContext();
    if (!auth)
        redirect("/login");
    return auth;
}
export async function requireArenaAccess() {
    {
        const result = await remoteArenaContext(requiredBackendOrigin());
        if (result.redirectTo)
            redirect(result.redirectTo);
        if (!result.auth?.arenaId)
            redirect("/login");
        return result.auth as AuthContext & {
            arenaId: string;
            arenaName: string | null;
        };
    }
}
