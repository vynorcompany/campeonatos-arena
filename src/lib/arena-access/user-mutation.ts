import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { revalidatePath } from "next/cache";
import { remoteUserMutation } from "@/lib/backend/user-mutations-client";
import type { UserOperation, UserActionState } from "@/lib/backend/contracts/user-mutations";
export async function runUserMutation(operation: UserOperation, form: FormData): Promise<UserActionState> {
    const origin = requiredBackendOrigin();
    let result: UserActionState;
    result = await remoteUserMutation(origin, operation, form).catch(() => ({ error: 'Não foi possível confirmar a alteração. Confira o acesso antes de tentar novamente.', success: null }));
    return finish(result);
}
function finish(result: UserActionState) { if (!result.error) {
    for (const path of ['/painel', '/usuarios', '/minha-conta', '/arena'])
        revalidatePath(path);
} return result; }
