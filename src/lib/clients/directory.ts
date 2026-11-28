import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { clientDirectorySchema, clientDirectoryQuerySchema, type ClientDirectoryQuery } from '@/lib/backend/contracts/client-directory';
import { managementCookieHeader } from '@/lib/backend/management-context-client';
import { readBackendContract } from '@/lib/backend/http-client';
export async function getClientDirectory(arenaId: string, input: ClientDirectoryQuery) {
    const query = clientDirectoryQuerySchema.parse(input);
    {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(query))
            if (value !== undefined)
                params.set(key, value);
        const cookie = await managementCookieHeader();
        return readBackendContract(requiredBackendOrigin(), `/api/management/clients?${params}`, clientDirectorySchema, cookie ? { cookie } : undefined, { timeoutMs: 60000 });
    }
}
