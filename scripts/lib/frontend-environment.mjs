export const frontendApplicationKeys=['APP_URL','ARENA_COOKIE_NAME','NODE_ENV','PORTAL_PWA_ENABLED','RAILWAY_GIT_COMMIT_SHA','SESSION_COOKIE_NAME','VX4_BACKEND_ORIGIN'];
const processKeys=['PATH','HOME','TMPDIR','TMP','TEMP','LANG','LC_ALL','TZ','SYSTEMROOT','SSL_CERT_FILE','SSL_CERT_DIR','NODE_EXTRA_CA_CERTS','CI','GITHUB_ACTIONS','NEXT_TELEMETRY_DISABLED'];

/** Explicit allowlist: adding a backend credential can never implicitly expose it to the frontend. */
export function frontendEnvironment(source) {
 const origin=new URL(source.VX4_BACKEND_ORIGIN || 'http://invalid');
 if(!source.VX4_BACKEND_ORIGIN || !['http:','https:'].includes(origin.protocol) || origin.username || origin.password || origin.search || origin.hash || origin.pathname!=='/')throw Error('A origem independente do backend é obrigatória.');
 const port=Number(source.PORT || 3000);
 if(!Number.isSafeInteger(port) || port<1 || port>65535)throw Error('Porta inválida para o frontend.');
 const environment={};
 for(const key of [...frontendApplicationKeys,...processKeys])if(typeof source[key]==='string')environment[key]=source[key];
 environment.VX4_BACKEND_ORIGIN=origin.origin;
 environment.PORT=String(port);environment.HOSTNAME=source.HOSTNAME || '::';
 environment.NODE_ENV=source.NODE_ENV || 'production';
 return environment;
}
