import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { readBackendContract } from '@/lib/backend/http-client';
import { managementCookieHeader } from '@/lib/backend/management-context-client';
import { regulationHistoryDataSchema, regulationPublicDataSchema } from '@/lib/backend/contracts/regulation';
export async function getRegulationHistory(arenaId: string) { const origin = requiredBackendOrigin(); const data = await readBackendContract(origin, '/api/management/settings/regulation', regulationHistoryDataSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 }); return { documents: data.documents.map(row => ({ ...row, createdAt: new Date(row.createdAt) })) }; }
export async function getPublicRegulation(slug: string) { if (!slug || slug.length > 200)
    return null; const origin = requiredBackendOrigin(); return readBackendContract(origin, `/api/public/regulation/${encodeURIComponent(slug)}`, regulationPublicDataSchema, { cookie: '' }, { timeoutMs: 60000 }); }
