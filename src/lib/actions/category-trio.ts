"use server";
import {runCategoryCompetitionMutation} from "@/lib/tournament/category-competition-mutation";
export async function recordCategoryTrioGameAction(_previous:{error?:string;success?:boolean},form:FormData):Promise<{error?:string;success?:boolean}>{const result=await runCategoryCompetitionMutation("trio-game",form);return result.state?.error?{error:result.state.error}:{success:true};}
