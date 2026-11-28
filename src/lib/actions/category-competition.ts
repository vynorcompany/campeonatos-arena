"use server";
import {runCategoryCompetitionMutation} from "@/lib/tournament/category-competition-mutation";
import type {LeagueMatchResultActionState} from "./league-match-result-state";
export async function createCategoryCompetitionAction(form:FormData){const result=await runCategoryCompetitionMutation("create",form);return result.state?.error?{error:result.state.error}:true;}
export async function addManualPairAction(form:FormData){const result=await runCategoryCompetitionMutation("pair-add",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function removeCategoryPairAction(form:FormData){const result=await runCategoryCompetitionMutation("pair-remove",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function generateCategoryDrawAction(form:FormData){const result=await runCategoryCompetitionMutation("draw-generate",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function moveCategoryPairAction(form:FormData){const result=await runCategoryCompetitionMutation("pair-move",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function updateTournamentCategorySettingsAction(form:FormData){const result=await runCategoryCompetitionMutation("settings",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function replaceCategoryPairPlayerAction(form:FormData){const result=await runCategoryCompetitionMutation("pair-replace",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function publishCategoryDrawAction(form:FormData){const result=await runCategoryCompetitionMutation("draw-publish",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function recordCategoryMatchResultAction(form:FormData){const result=await runCategoryCompetitionMutation("match-result",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function recordCategoryLeagueMatchResultAction(_:LeagueMatchResultActionState,form:FormData):Promise<LeagueMatchResultActionState>{const result=await runCategoryCompetitionMutation("league-result",form);return result.state??{error:null,success:true};}
export async function resetCategoryLeagueMatchResultAction(form:FormData){const result=await runCategoryCompetitionMutation("league-result-reset",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function reopenCategoryLeagueForEditingAction(form:FormData){const result=await runCategoryCompetitionMutation("league-edit",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function updateCategoryMatchStatusAction(form:FormData){const result=await runCategoryCompetitionMutation("match-status",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function updateCategoryMatchScheduleAction(form:FormData){const result=await runCategoryCompetitionMutation("match-schedule",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function finishCategoryCompetitionAction(form:FormData){const result=await runCategoryCompetitionMutation("finish",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function updateCategoryPublicVisibilityAction(form:FormData){const result=await runCategoryCompetitionMutation("visibility",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function updateLeaguePrizeAction(form:FormData){const result=await runCategoryCompetitionMutation("league-prize",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function updateLeagueCategoryAction(form:FormData){const result=await runCategoryCompetitionMutation("league-settings",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function runLeagueLifecycleAction(form:FormData){const result=await runCategoryCompetitionMutation("league-close",form);if(result.state?.error)throw Error(result.state.error);return true;}
export async function reopenLeagueCycleAction(form:FormData){const result=await runCategoryCompetitionMutation("league-reopen",form);if(result.state?.error)throw Error(result.state.error);return true;}
