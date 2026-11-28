"use server";
import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import { remoteSmartLookup } from "@/lib/backend/lookup-client";
export async function createSmartLookupAction(form: FormData) { try {
    const origin = requiredBackendOrigin();
    return await remoteSmartLookup(origin, form);
}
catch {
    return { error: "Não foi possível confirmar o cadastro. Confira a listagem antes de tentar novamente." };
} }
