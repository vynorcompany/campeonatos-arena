import 'server-only';
import {requiredBackendOrigin} from '@/lib/backend/required-origin';
import {readBackendContract} from '@/lib/backend/http-client';
import {managementCookieHeader} from '@/lib/backend/management-context-client';
import {rankingDirectorySchema} from '@/lib/backend/contracts/ranking-directory';
export async function getRankingDirectory() {
 return readBackendContract(requiredBackendOrigin(),'/api/management/tournaments/ranking-directory',rankingDirectorySchema,{cookie:await managementCookieHeader()??''});
}
