import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { revalidatePath } from "next/cache";
import { refreshCalendarRoutes } from "@/lib/calendar/revalidation";
import { arenaBookingPath } from "@/lib/arena-booking-path";
import { remoteCourtSettingsMutation } from "@/lib/backend/court-settings-client";
import { courtSettingsFields, courtSettingsInputSchema, type CourtSettingsOperation } from "@/lib/backend/contracts/court-settings";
export async function runCourtSettingsMutation(operation: CourtSettingsOperation, form: FormData) { const origin = requiredBackendOrigin(); const result = await remoteCourtSettingsMutation(origin, operation, form).catch(() => ({ error: 'Não foi possível confirmar a alteração. Confira os dados antes de tentar novamente.' })); if (!result.error) {
    refreshCalendarRoutes();
    revalidatePath('/arena');
    if ('cacheSlugs' in result)
        for (const slug of result.cacheSlugs ?? []) {
            revalidatePath(`/reservar/${encodeURIComponent(slug)}`);
            revalidatePath(`/classificacao/${encodeURIComponent(slug)}`);
            revalidatePath(arenaBookingPath(slug));
        }
} return { error: result.error, ...('success' in result ? { success: result.success } : {}) }; }
