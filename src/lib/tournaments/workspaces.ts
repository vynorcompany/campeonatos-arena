import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { readBackendContract } from "@/lib/backend/http-client";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
import { tournamentWorkspaceQuerySchema, tournamentCategoriesSchema, tournamentGamesSchema, tournamentOverviewSchema } from "@/lib/backend/contracts/tournament-workspaces";
export async function getTournamentCategories(tournamentId: string) {
    try {
        const query = tournamentWorkspaceQuerySchema.parse({ view: "categories", tournamentId });
        const origin = requiredBackendOrigin();
        return await readBackendContract(origin, `/api/management/tournaments/workspace?${new URLSearchParams(query)}`, tournamentCategoriesSchema, { cookie: await managementCookieHeader() ?? "" });
    }
    catch {
        throw Error("Não foi possível consultar as categorias do evento.");
    }
}
export async function getTournamentGames(tournamentId: string) {
    try {
        const query = tournamentWorkspaceQuerySchema.parse({ view: "games", tournamentId });
        const origin = requiredBackendOrigin();
        return await readBackendContract(origin, `/api/management/tournaments/workspace?${new URLSearchParams(query)}`, tournamentGamesSchema, { cookie: await managementCookieHeader() ?? "" });
    }
    catch {
        throw Error("Não foi possível consultar os jogos do evento.");
    }
}
export async function getTournamentOverview(tournamentId: string) {
    try {
        const query = tournamentWorkspaceQuerySchema.parse({ view: "overview", tournamentId });
        const origin = requiredBackendOrigin();
        const data = await readBackendContract(origin, `/api/management/tournaments/workspace?${new URLSearchParams(query)}`, tournamentOverviewSchema, { cookie: await managementCookieHeader() ?? "" });
        const tournament = data.tournament;
        return { ...data, tournament: tournament ? { ...tournament, createdAt: new Date(tournament.createdAt), updatedAt: new Date(tournament.updatedAt), firstBonusUntil: tournament.firstBonusUntil ? new Date(tournament.firstBonusUntil) : null, publicRegistrations: tournament.publicRegistrations.map(registration => ({ ...registration, createdAt: new Date(registration.createdAt) })) } : null };
    }
    catch {
        throw Error("Não foi possível consultar o evento.");
    }
}
