import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { readBackendContract } from '@/lib/backend/http-client';
import { managementCookieHeader } from '@/lib/backend/management-context-client';
import { stockSummaryDataSchema } from '@/lib/backend/contracts/audit-workspace';
export async function getStockSummary(arenaId: string) { const origin = requiredBackendOrigin(); return readBackendContract(origin, '/api/management/products/summary', stockSummaryDataSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 }); }
