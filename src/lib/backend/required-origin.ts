import 'server-only';
import {backendOrigin} from './http-client';

/** Frontend operations must never fall back to private services or credentials. */
export function requiredBackendOrigin(): string {
 const origin=process.env.VX4_BACKEND_ORIGIN;
 if(!origin)throw new Error('Backend do VX4 indisponível.');
 return backendOrigin(origin).origin;
}
