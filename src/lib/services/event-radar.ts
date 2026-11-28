import "server-only";
import {requiredBackendOrigin} from '@/lib/backend/required-origin';
import {readBackendContract} from '@/lib/backend/http-client';
import {eventRadarSchema,type PublicRadarEvent} from '@/lib/backend/contracts/event-radar';
export type {PublicRadarEvent} from '@/lib/backend/contracts/event-radar';
export async function getEventRadar(): Promise<PublicRadarEvent[]> {
  return readBackendContract(requiredBackendOrigin(),'/api/public/event-radar',eventRadarSchema);
}
