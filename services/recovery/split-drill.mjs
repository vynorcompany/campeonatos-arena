/** Validate the two independently archived artifacts before any restore container starts. */
export function splitRecoveryApplications(manifest){
 if(manifest.applications===undefined)return null;
 const values=Object.entries(manifest.applications);
 if(values.length!==2)throw Error('Both split application artifacts are required.');
 const result={};
 for(const [name,application] of values){
  if(!['frontend','backend'].includes(application?.serviceRole)||result[application.serviceRole]||!/^[a-f0-9]{40}$/.test(application.revision||'')||!/^[A-Za-z0-9_-]{1,128}$/.test(application.buildId||'')||!new RegExp('^\\.service-build/'+application.serviceRole+'-[A-Za-z0-9]+$').test(application.project||''))throw Error('Invalid split application identity.');
  const snapshots=manifest.snapshots.filter(item=>item.kind==='application'&&item.name===name&&item.serviceRole===application.serviceRole);
  if(snapshots.length!==1||JSON.stringify(snapshots[0].application)!==JSON.stringify(application))throw Error('Split artifact identity does not match its snapshot.');
  result[application.serviceRole]={...application,snapshotName:name};
 }
 if(!result.frontend||!result.backend||result.frontend.revision!==result.backend.revision)throw Error('Split application revisions must match.');
 return result;
}
export function splitNativeRoot(application){return application.project+'/.next/standalone/'+application.project;}
export function splitRecoveryEnvironments(runtimeUrl,origin,identity){
 const url=new URL(runtimeUrl);
 if(url.hostname!=='restore-db'||url.pathname!=='/arena_full_drill'||url.username!=='arena_runtime'||origin!=='http://127.0.0.1:8080')throw Error('Only the isolated split recovery network is accepted.');
 return {
  frontend:{NODE_ENV:'production',PORT:'8080',HOSTNAME:'::',APP_URL:origin,VX4_BACKEND_ORIGIN:'http://restore-backend:8080',VX4_FRONTEND_AUDIT_KEY_ID:'restore',VX4_FRONTEND_AUDIT_PRIVATE_KEY:identity.privateKey},
  backend:{NODE_ENV:'production',PORT:'8080',APP_URL:origin,APP_DATABASE_URL:runtimeUrl,VX4_BACKEND_ORIGIN:'http://127.0.0.1:9',VX4_FRONTEND_ORIGINS:JSON.stringify([origin]),VX4_FRONTEND_AUDIT_PUBLIC_KEYS:JSON.stringify({restore:identity.publicKey}),RAILWAY_VOLUME_MOUNT_PATH:'/app/uploads',PLAN_PRICE_WORKER_ENABLED:'false',LESSON_CREDIT_WORKER_ENABLED:'false',PORTAL_CHECKOUT_EXPIRY_WORKER_ENABLED:'false'},
 };
}
