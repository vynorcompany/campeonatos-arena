import {z} from 'zod';
const common={requestId:z.string().uuid(),method:z.enum(['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS']),path:z.string().min(1).max(2048).refine(value=>value.startsWith('/')&&!value.startsWith('//')&&!/[?#\u0000-\u001f\u007f]/.test(value)),arenaSlug:z.string().min(1).max(160).optional(),operation:z.string().max(200).regex(/^(?:PAGE_VIEW|(?:API|REQUEST):(?:GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)|ACTION:[A-Za-z0-9_$]+)$/),publicAction:z.boolean()};
const completion={...common,statusCode:z.number().int().min(100).max(599),elapsedMs:z.number().int().min(0).max(86_400_000),attachment:z.boolean(),responseCookies:z.array(z.string().max(8192)).max(8)};
export const frontendAuditInputSchema=z.discriminatedUnion('stage',[
 z.object({...common,stage:z.literal('REQUESTED')}).strict(),
 z.object({...completion,stage:z.literal('RESPONDED')}).strict(),
 z.object({...completion,stage:z.literal('INTERRUPTED')}).strict(),
]);
