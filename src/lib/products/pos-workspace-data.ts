import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { cashWorkspaceDataSchema, salesWorkspaceDataSchema } from '@/lib/backend/contracts/cash-register';
import { readBackendContract } from '@/lib/backend/http-client';
import { managementCookieHeader } from '@/lib/backend/management-context-client';
export async function getCashWorkspaceData(arenaId: string) {
    const origin = requiredBackendOrigin();
    const data = await readBackendContract(origin, '/api/management/pos/workspaces/cash', cashWorkspaceDataSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 });
    return { ...data, referenceDate: new Date(data.referenceDate) };
}
export async function getSalesWorkspaceData(arenaId: string) {
    const origin = requiredBackendOrigin();
    const data = await readBackendContract(origin, '/api/management/pos/workspaces/sales', salesWorkspaceDataSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 });
    return { ...data, sales: data.sales.map(row => ({ ...row, createdAt: new Date(row.createdAt) })), stockMovements: data.stockMovements.map(row => ({ ...row, createdAt: new Date(row.createdAt) })) };
}
