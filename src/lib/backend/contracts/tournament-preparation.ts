import {z} from 'zod';

export const tournamentPreparationQuerySchema=z.object({
 view:z.enum(['pairs','groups']),tournamentId:z.string().trim().min(1).max(128).optional(),
}).strict();
const named=z.object({id:z.string(),name:z.string()}).strict();
const pair=named.extend({totalPoints:z.number().int()}).strict();
export const tournamentPairsWorkspaceSchema=z.object({
 activeTournaments:z.array(named),
 activeTournament:z.object({
  id:z.string(),publicRegistrationCount:z.number().int().nonnegative(),
  entries:z.array(z.object({id:z.string(),playerId:z.string(),seedPoints:z.number().int(),player:z.object({name:z.string()}).strict()}).strict()),
  pairs:z.array(pair.extend({
   group:z.object({name:z.string()}).strict().nullable(),
   players:z.array(z.object({playerId:z.string(),slot:z.number().int(),player:z.object({name:z.string(),photoUrl:z.string()}).strict()}).strict()),
  }).strict()),
 }).strict().nullable(),
}).strict();
export const tournamentGroupsWorkspaceSchema=z.object({
 activeTournaments:z.array(named),
 activeTournament:z.object({
  id:z.string(),groupCount:z.number().int(),pairsPerGroup:z.number().int(),registrationPhase:z.string(),
  groups:z.array(named.extend({pairs:z.array(pair)}).strict()),
  matches:z.array(z.object({
   id:z.string(),groupId:z.string().nullable(),stage:z.string(),homePairId:z.string().nullable(),awayPairId:z.string().nullable(),
   homeScore:z.number().int().nullable(),awayScore:z.number().int().nullable(),
   homePair:z.object({name:z.string()}).strict().nullable(),awayPair:z.object({name:z.string()}).strict().nullable(),
  }).strict()),
 }).strict().nullable(),
}).strict();
export type TournamentGroupsWorkspace=z.infer<typeof tournamentGroupsWorkspaceSchema>;
