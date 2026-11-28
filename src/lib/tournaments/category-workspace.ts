import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { readBackendContract } from "@/lib/backend/http-client";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
import { tournamentCategoryQuerySchema, tournamentCategoryWorkspaceSchema } from "@/lib/backend/contracts/tournament-category-workspace";
export async function getTournamentCategoryWorkspace(tournamentId: string, categoryId: string) {
    try {
        const query = tournamentCategoryQuerySchema.parse({ tournamentId, categoryId }), origin = requiredBackendOrigin();
        const data = await readBackendContract(origin, `/api/management/tournaments/category?${new URLSearchParams(query)}`, tournamentCategoryWorkspaceSchema, { cookie: await managementCookieHeader() ?? "" });
        return { ...data, medicalRequests: data.medicalRequests.map(request => ({ ...request, requestedAt: new Date(request.requestedAt) })) };
    }
    catch {
        throw Error("Não foi possível consultar a categoria.");
    }
}
