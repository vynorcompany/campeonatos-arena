"use server";
import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import { revalidatePath } from "next/cache";
import { remotePortalAuthentication } from "@/lib/backend/portal-auth-client";
import type { PublicAuthOperation } from "@/lib/backend/contracts/player-auth";
export type AthleteEmailAccessState = {
    error: string | null;
    success?: string;
};
async function execute(operation: PublicAuthOperation, form: FormData): Promise<AthleteEmailAccessState> {
    let result: AthleteEmailAccessState;
    {
        try {
            result = await remotePortalAuthentication(requiredBackendOrigin(), operation, form);
        }
        catch {
            return { error: "Não foi possível validar o acesso. Tente novamente." };
        }
    }
    if (operation === "confirm-email" && result.success)
        revalidatePath("/reservar", "layout");
    return result;
}
export async function requestAthleteEmailVerificationAction(_: AthleteEmailAccessState, form: FormData): Promise<AthleteEmailAccessState> {
    return execute("request-email-verification", form);
}
export async function confirmAthleteEmailAction(_: AthleteEmailAccessState, form: FormData): Promise<AthleteEmailAccessState> {
    return execute("confirm-email", form);
}
export async function requestAthleteEmailPasswordResetAction(_: AthleteEmailAccessState, form: FormData): Promise<AthleteEmailAccessState> {
    return execute("request-email-reset", form);
}
export async function completeAthleteEmailPasswordResetAction(_: AthleteEmailAccessState, form: FormData): Promise<AthleteEmailAccessState> {
    return execute("complete-email-reset", form);
}
