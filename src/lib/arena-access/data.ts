import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { readBackendContract } from "@/lib/backend/http-client";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
import { accessProfilesSchema, accessProfileSchema, accessUsersSchema } from "@/lib/backend/contracts/arena-access";
export async function getAccessProfiles(arenaId: string) { const origin = requiredBackendOrigin(); return readBackendContract(origin, '/api/management/access/profiles', accessProfilesSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 }); }
export async function getAccessProfile(arenaId: string, id: string) { if (!id || id.length > 200)
    return null; const origin = requiredBackendOrigin(); return readBackendContract(origin, `/api/management/access/profiles/detail/${encodeURIComponent(id)}`, accessProfileSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 }); }
export async function getAccessUsers(arenaId: string, q: string) { const origin = requiredBackendOrigin(); const data = await readBackendContract(origin, `/api/management/access/users?q=${encodeURIComponent(q)}`, accessUsersSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 }); return { ...data, invites: data.invites.map(row => ({ ...row, expiresAt: new Date(row.expiresAt) })) }; }
