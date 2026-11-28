import 'server-only';
import {prisma} from '@/lib/prisma';
import {eventRadarSchema} from '../contracts/event-radar';

export async function resolveEventRadar() {
 const [result]=await prisma.$queryRaw<{events:unknown}[]>`SELECT public.public_event_radar() AS events`;
 return eventRadarSchema.parse(result?.events??[]);
}
