"use server";
import {runRankingMutation} from "@/lib/tournament/ranking-mutation";
import type {RankingActionState} from "./shared";
export async function createRankingProfileAction(form:FormData){const result=await runRankingMutation("create",form);if(result.state?.error)throw Error(result.state.error);if(!result.rankingId)throw Error("Não foi possível identificar o ranking criado.");return result.rankingId;}
export async function updateRankingProfileAction(form:FormData){const result=await runRankingMutation("profile",form);if(result.state?.error)throw Error(result.state.error);}
export async function updateRankingPointsAction(form:FormData){const result=await runRankingMutation("points",form);if(result.state?.error)throw Error(result.state.error);}
export async function resetRankingPointsAction(form:FormData){const result=await runRankingMutation("reset",form);if(result.state?.error)throw Error(result.state.error);}
export async function createRankingCycleAction(form:FormData){const result=await runRankingMutation("cycle",form);if(result.state?.error)throw Error(result.state.error);}
export async function deleteRankingProfileAction(form:FormData){const result=await runRankingMutation("delete",form);if(result.state?.error)throw Error(result.state.error);}
export async function updateRankingConfigurationAction(_:RankingActionState,form:FormData):Promise<RankingActionState>{const result=await runRankingMutation("configuration",form);return result.state??{error:null,success:null};}
