import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { dashboardOverviewSchema, dashboardQuerySchema, type DashboardQuery } from "@/lib/backend/contracts/dashboard";
import { readBackendContract } from "@/lib/backend/http-client";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
export async function getDashboardOverview(arenaId: string, input: DashboardQuery) {
    const query = dashboardQuerySchema.parse(input);
    {
        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(query))
            if (value !== undefined)
                params.set(key, value);
        const cookie = await managementCookieHeader();
        return readBackendContract(requiredBackendOrigin(), `/api/management/dashboard?${params}`, dashboardOverviewSchema, cookie ? { cookie } : undefined, { timeoutMs: 45000 });
    }
}
