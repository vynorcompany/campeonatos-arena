"use server";
import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import { revalidatePath } from "next/cache";
import { remotePortalNotificationRead } from "@/lib/backend/notifications-client";
export async function markAllPublicPlayerNotificationsReadAction(arenaSlug: string, entries: Array<{
    id: string;
    source: 'PLAYER' | 'ARENA' | 'FINANCE';
}>) {
    let result;
    {
        try {
            result = await remotePortalNotificationRead(requiredBackendOrigin(), arenaSlug, entries);
        }
        catch {
            return { error: 'Não foi possível salvar a leitura. Tente novamente.' };
        }
    }
    if (!result.error) {
        revalidatePath(`/classificacao/${arenaSlug}`);
        revalidatePath('/home');
    }
    return result;
}
export async function markPublicPlayerNotificationReadAction(arenaSlug: string, id: string, source: 'PLAYER' | 'ARENA' | 'FINANCE') {
    return markAllPublicPlayerNotificationsReadAction(arenaSlug, [{ id, source }]);
}
