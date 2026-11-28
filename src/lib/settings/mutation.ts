import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { revalidatePath } from 'next/cache';
import { remoteArenaSettingsMutation } from '@/lib/backend/arena-settings-client';
import type { ArenaSettingsMutation } from '@/lib/backend/contracts/arena-settings';
export async function runArenaSettingsMutation(operation: ArenaSettingsMutation | 'device-revoke', form: FormData) { const origin = requiredBackendOrigin(); let result: {
    error: string | null;
}; result = await remoteArenaSettingsMutation(origin, operation, form).catch(() => ({ error: 'Não foi possível confirmar a alteração. Confira os dados antes de tentar novamente.' })); if (result.error === null) {
    revalidatePath(operation === 'printer' ? '/configuracoes/impressora' : operation === 'policies' ? '/configuracoes/politicas' : operation === 'device-revoke' ? '/configuracoes/dispositivos' : '/configuracoes/privacidade');
    if (operation === 'policies' || operation === 'privacy-respond')
        revalidatePath('/classificacao', 'layout');
} return result; }
