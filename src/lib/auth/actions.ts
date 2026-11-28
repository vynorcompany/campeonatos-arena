"use server";
import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/session";
import { remoteManagementAuthentication } from "@/lib/backend/management-auth-client";
import type { ManagementAuthOperation, ManagementAuthOutcome, LoginState, RegisterArenaState } from "@/lib/backend/contracts/management-auth";
export type { LoginState, RegisterArenaState } from "@/lib/backend/contracts/management-auth";
async function execute(operation: ManagementAuthOperation, form: FormData): Promise<ManagementAuthOutcome> {
    let result: ManagementAuthOutcome;
    {
        try {
            result = await remoteManagementAuthentication(requiredBackendOrigin(), operation, form);
        }
        catch {
            return { error: "Não foi possível validar o acesso. Tente novamente." };
        }
    }
    if (result.redirectTo)
        redirect(result.redirectTo);
    return result;
}
export async function loginAction(_: LoginState, form: FormData): Promise<LoginState> { return execute("login", form); }
export async function registerArenaAction(_: RegisterArenaState, form: FormData): Promise<RegisterArenaState> { return execute("register-arena", form); }
export async function logoutAction() { const result = await execute("logout", new FormData()); if (result.error)
    throw new Error(result.error); }
export async function setActiveArenaAction(form: FormData) { const result = await execute("select-arena", form); if (result.error)
    throw new Error(result.error); }
export async function setWorkspaceAction(form: FormData) { const result = await execute("select-workspace", form); if (result.error)
    throw new Error(result.error); }
export async function redirectIfAuthenticated() {
    const auth = await getAuthContext();
    if (auth)
        redirect(["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(auth.systemRole) ? "/agencia" : "/painel");
}
