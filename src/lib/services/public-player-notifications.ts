import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { cookies } from 'next/headers';
import { readBackendContract } from '@/lib/backend/http-client';
import { portalNotificationsSchema, arenaSlugSchema } from '@/lib/backend/contracts/notifications';
export type { AthletePortalNotification } from '@/lib/backend/contracts/notifications';
export async function getAthletePortalNotifications(arenaSlug: string, playerId: string) {
    {
        arenaSlugSchema.parse(arenaSlug);
        const token = (await cookies()).get('arena_player_session')?.value;
        return readBackendContract(requiredBackendOrigin(), `/api/portal/notifications?arena=${encodeURIComponent(arenaSlug)}`, portalNotificationsSchema, token ? { cookie: `arena_player_session=${encodeURIComponent(token)}` } : undefined, { timeoutMs: 60000 });
    }
}
