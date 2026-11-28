import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { clientLoyaltyQuerySchema, clientLoyaltySchema } from '@/lib/backend/contracts/client-loyalty';
import { managementCookieHeader } from '@/lib/backend/management-context-client';
import { readBackendContract } from '@/lib/backend/http-client';
export async function getClientLoyalty(playerId: string) {
    const query = clientLoyaltyQuerySchema.parse({ playerId });
    {
        const cookie = await managementCookieHeader();
        return readBackendContract(requiredBackendOrigin(), `/api/management/clients/loyalty?playerId=${encodeURIComponent(query.playerId)}`, clientLoyaltySchema, cookie ? { cookie } : undefined, { timeoutMs: 60000 });
    }
}
