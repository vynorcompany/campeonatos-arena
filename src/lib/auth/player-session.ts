import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { cookies } from "next/headers";
import { readBackendContract } from "@/lib/backend/http-client";
import { publicPlayerContextSchema } from "@/lib/backend/contracts/player-context";
export async function getPublicPlayerContext(arenaSlug: string) {
    {
        const token = (await cookies()).get("arena_player_session")?.value;
        return readBackendContract(requiredBackendOrigin(), `/api/portal/session?arena=${encodeURIComponent(arenaSlug)}`, publicPlayerContextSchema, token ? { cookie: `arena_player_session=${encodeURIComponent(token)}` } : undefined);
    }
}
export async function getPublicPlayerAuth(arenaSlug: string) {
    return (await getPublicPlayerContext(arenaSlug)).currentClient;
}
export async function getPublicAthleteIdentity() {
    return (await getPublicPlayerContext("")).athleteIdentity;
}
export async function requirePublicPlayerAuth(arenaSlug: string) {
    const auth = await getPublicPlayerAuth(arenaSlug);
    if (!auth)
        throw new Error("Entre na sua conta de cliente para realizar uma reserva.");
    return auth;
}
