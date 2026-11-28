import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import 'server-only';
import { readBackendContract } from '@/lib/backend/http-client';
import { managementCookieHeader } from '@/lib/backend/management-context-client';
import { auditWorkspaceDataSchema, type AuditWorkspaceQuery } from '@/lib/backend/contracts/audit-workspace';
export async function getAuditWorkspace(arenaId: string, filters: AuditWorkspaceQuery, global: boolean) { const origin = requiredBackendOrigin(); const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)])); const data = await readBackendContract(origin, `/api/management/audit?${params}`, auditWorkspaceDataSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 }); return { ...data, events: data.events.map(event => ({ ...event, createdAt: new Date(event.createdAt) })) }; }
