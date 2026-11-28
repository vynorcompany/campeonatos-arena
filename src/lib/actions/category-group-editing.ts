"use server";
import {runCategoryCompetitionMutation} from "@/lib/tournament/category-competition-mutation";
import type {CategoryGroupsInput} from "@/lib/backend/contracts/category-competition-actions";
export async function saveCategoryGroupsAction(input:CategoryGroupsInput):Promise<{success:true}|{success:false;error:string}>{const result=await runCategoryCompetitionMutation("groups-save",input);return result.state?.error?{success:false,error:result.state.error}:{success:true};}
