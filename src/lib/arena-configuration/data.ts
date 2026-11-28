import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
import { readBackendContract } from "@/lib/backend/http-client";
import { configurationDataSchema, agentKeysDataSchema, type ConfigurationSection } from "@/lib/backend/contracts/arena-configuration";
export async function getArenaConfiguration(arenaId: string, section: ConfigurationSection) { const origin = requiredBackendOrigin(); return readBackendContract(origin, `/api/management/arena/configuration?section=${section}`, configurationDataSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 }); }
export async function getAgentKeys(arenaId: string) { const origin = requiredBackendOrigin(); const data = await readBackendContract(origin, '/api/management/arena/agent-keys', agentKeysDataSchema, { cookie: (await managementCookieHeader()) ?? '' }, { timeoutMs: 60000 }); return { keys: data.keys.map(row => ({ ...row, expiresAt: new Date(row.expiresAt), revokedAt: row.revokedAt ? new Date(row.revokedAt) : null, lastUsedAt: row.lastUsedAt ? new Date(row.lastUsedAt) : null })) }; }
