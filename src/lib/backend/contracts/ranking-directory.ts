import {z} from 'zod';
export const rankingDirectorySchema=z.array(z.object({
 id:z.string(),name:z.string(),type:z.enum(['PAIR','INDIVIDUAL']),model:z.enum(['LEAGUE','KNOCKOUT']),
 isGeneral:z.boolean(),feedsGeneralRanking:z.boolean(),_count:z.object({tournaments:z.number().int().nonnegative()}).strict(),
}).strict());
export type RankingDirectory=z.infer<typeof rankingDirectorySchema>;
