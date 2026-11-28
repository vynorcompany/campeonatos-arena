import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { remoteAccessMutation } from "@/lib/backend/arena-access-client";
import type { AccessOperation } from "@/lib/backend/contracts/arena-access";
export async function runAccessMutation(operation: AccessOperation, form: FormData) {
    const origin = requiredBackendOrigin();
    const result = await remoteAccessMutation(origin, operation, form);
    revalidatePath('/arena');
    revalidatePath('/painel');
    if (operation === 'create')
        redirect(`/arena/perfis/${result.profileId}`);
    if (operation === 'delete')
        redirect('/arena?section=profiles');
    revalidatePath(`/arena/perfis/${result.profileId}`);
}
