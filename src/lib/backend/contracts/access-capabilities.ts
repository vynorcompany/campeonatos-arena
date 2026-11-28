import {z} from 'zod';
export const accessCapabilitiesSchema=z.object({emailRecovery:z.boolean()}).strict();
