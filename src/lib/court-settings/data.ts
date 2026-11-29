import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
import { readBackendContract } from "@/lib/backend/http-client";
import { courtConfigurationSchema } from "@/lib/backend/contracts/court-settings";
export async function getCourtConfiguration(arenaId: string) { const origin = requiredBackendOrigin(); return readBackendContract(origin, '/api/management/court-settings?includeSchedule=true&includeControls=true', courtConfigurationSchema, { cookie: await managementCookieHeader() ?? '' }, { timeoutMs: 60000 }); }
