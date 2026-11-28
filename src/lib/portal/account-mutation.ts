import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { revalidatePath } from "next/cache";
import { portalAccountPayload, remotePortalAccountMutation } from "@/lib/backend/portal-account-client";
import type { PortalAccountOperation } from "@/lib/backend/contracts/portal-account";
export async function runPortalAccountMutation(operation: PortalAccountOperation, form: FormData) { let result; try {
    const input = await portalAccountPayload(operation, form), origin = requiredBackendOrigin();
    result = await remotePortalAccountMutation(origin, operation, input);
}
catch {
    return { error: "Não foi possível confirmar a operação. Confira os dados antes de tentar novamente." };
} if ((!("error" in result) || !result.error) && !("closed" in result && result.closed)) {
    const slug = String(form.get("arenaSlug") ?? "");
    if (operation === "privacy") {
        revalidatePath(`/classificacao/${slug}`, "layout");
        revalidatePath("/configuracoes/privacidade");
    }
    else {
        revalidatePath(`/classificacao/${slug}`);
        if (operation === "profile") {
            revalidatePath("/jogadores");
            revalidatePath("/professores");
        }
        if (operation === "payment")
            revalidatePath("/home");
    }
} return result; }
