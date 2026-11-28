import {z} from 'zod';
export const eventRadarSchema=z.array(z.object({
 id:z.string(),name:z.string(),description:z.string(),publicSlug:z.string(),registrationPhase:z.string(),creationMode:z.string(),
 arena:z.object({name:z.string(),logoUrl:z.string(),city:z.string(),state:z.string()}).strict(),
 categories:z.array(z.object({id:z.string(),name:z.string(),gender:z.string()}).strict()),
}).strict()).max(80);
export type PublicRadarEvent=z.infer<typeof eventRadarSchema>[number];
