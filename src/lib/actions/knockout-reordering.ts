"use server";
import {runCategoryCompetitionMutation} from "@/lib/tournament/category-competition-mutation";
import type {CategoryKnockoutInput} from "@/lib/backend/contracts/category-competition-actions";
export async function swapKnockoutParticipantsAction(input:CategoryKnockoutInput):Promise<{success:true}|{success:false;error:string}>{const result=await runCategoryCompetitionMutation("knockout-swap",input);return result.state?.error?{success:false,error:result.state.error}:{success:true};}
