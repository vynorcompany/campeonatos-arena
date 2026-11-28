import 'server-only';
import {requiredBackendOrigin} from '@/lib/backend/required-origin';
import {readBackendContract} from '@/lib/backend/http-client';
import {accessCapabilitiesSchema} from '@/lib/backend/contracts/access-capabilities';
export async function getAccessCapabilities() {
 try{return await readBackendContract(requiredBackendOrigin(),'/api/public/access-capabilities',accessCapabilitiesSchema);}
 catch{return {emailRecovery:false};}
}
