import "server-only";
import * as actions from "./tournament-rankings-actions";
import {rankingMutationInputSchema,rankingMutationOutcomeSchema,type RankingMutationOperation} from "../contracts/tournament-ranking-actions";
const safeMessages=new Set(["Nome do ranking muito curto.","Nome do ranking muito longo.","Descrição do ranking muito longa.","Informe o nome do ciclo.","Nome do ciclo muito longo.","Informe a data inicial.","Data final inválida.","Dados inválidos.","A arena já possui um Ranking Geral.", "A data inicial deve ser anterior ou igual à data final.", "Apenas um ranking de duplas pode alimentar o Ranking Geral.", "Informe as datas inicial e final do período.", "Informe os pontos para 1º lugar.", "Informe os pontos para 2º lugar.", "Informe os pontos para 3º lugar.", "Informe os pontos para Participação.", "Informe os pontos para Quartas de final.", "Informe os pontos para Semifinal.", "Já existe um ranking com este nome na arena.", "Não foi possível atualizar o ranking.", "Não foi possível serializar a atualização do ranking.", "Não pode alterar o tipo ou o modelo depois que uma competição de categoria começa.", "O Ranking Geral precisa ser individual.", "O modelo do ranking não é compatível com as categorias vinculadas.", "O ranking precisa permanecer no modelo Mata-mata enquanto houver torneios vinculados.", "Ranking individual inválido para esta arena.", "Ranking inválido.", "Ranking não encontrado.", "Selecione um ciclo válido.", "Um ranking vinculado a categorias de duplas não pode se tornar individual.", "Um ranking vinculado a torneios legados não pode se tornar ranking de duplas."]);
export const rankingUncertainMessage="Não foi possível confirmar a alteração. Confira o ranking antes de tentar novamente.";
export function safeRankingError(error:unknown){return error instanceof Error&&safeMessages.has(error.message)?error.message:rankingUncertainMessage;}
export async function executeRankingMutation(operation:RankingMutationOperation,input:unknown){
 const fields=rankingMutationInputSchema(operation).parse(input),form=new FormData();for(const [key,value] of Object.entries(fields))form.set(key,value);
 const outcome:{rankingId:string|null;state:{error:string|null;success:string|null}|null;refresh:boolean;paths:string[]}={rankingId:null,state:null,refresh:false,paths:[]};
 const effects={refreshTournamentRoutes:()=>{outcome.refresh=true;},revalidatePath:(path:string):undefined=>{outcome.paths.push(path);return undefined;}};
 try{
  if(operation==="create")outcome.rankingId=await actions.createRankingProfileAction(form,effects);
  else if(operation==="configuration"){
   const state=await actions.updateRankingConfigurationAction({error:null,success:null},form,effects);
   outcome.state={error:state.error?safeRankingError(new Error(state.error)):null,success:state.success};
  }else await ({profile:actions.updateRankingProfileAction,points:actions.updateRankingPointsAction,reset:actions.resetRankingPointsAction,cycle:actions.createRankingCycleAction,delete:actions.deleteRankingProfileAction})[operation](form,effects);
 }catch(error){if(error instanceof Error&&safeMessages.has(error.message))outcome.state={error:error.message,success:null};else throw error;}
 return rankingMutationOutcomeSchema.parse(outcome);
}
