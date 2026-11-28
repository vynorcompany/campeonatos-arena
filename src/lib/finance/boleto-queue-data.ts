import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { readBackendContract } from '@/lib/backend/http-client';
import { managementCookieHeader } from '@/lib/backend/management-context-client';
import { boletoQueueDataSchema } from '@/lib/backend/contracts/boleto-queue';
export async function getBoletoQueue(arenaId: string, status: 'queue' | 'issued' | 'canceled', q: string) {
    const origin = requiredBackendOrigin();
    return readBackendContract(origin, `/api/management/finance/boleto-queue?${new URLSearchParams({ status, q })}`, boletoQueueDataSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 });
}
