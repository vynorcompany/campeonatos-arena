import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { revalidatePath } from "next/cache";
import { remoteAgencyMutation } from "@/lib/backend/agency-mutations-client";
import { agencyFields, agencyInputSchema, type AgencyOperation } from "@/lib/backend/contracts/agency-mutations";
export async function runAgencyMutation(operation: AgencyOperation, form: FormData) {
    const origin = requiredBackendOrigin();
    const result = await remoteAgencyMutation(origin, operation, form).catch(() => ({ error: 'Não foi possível confirmar a alteração. Confira os dados antes de tentar novamente.' }));
    if (!result.error) {
        if (operation === 'whatsapp-status') {
            if ('connected' in result && result.connected) {
                revalidatePath('/', 'layout');
                revalidatePath('/arena');
            }
        }
        else if (operation.startsWith('whatsapp-')) {
            if (operation !== 'whatsapp-qr')
                revalidatePath('/', 'layout');
            revalidatePath('/arena');
            revalidatePath('/agencia/conexoes');
        }
        else {
            for (const path of ['/agencia', '/agencia/arenas', '/agencia/arenas/usuarios'])
                revalidatePath(path);
        }
    }
    return { ...result, connected: 'connected' in result ? Boolean(result.connected) : false };
}
