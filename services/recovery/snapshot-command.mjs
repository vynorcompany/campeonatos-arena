const postgresStatusSql = `BEGIN READ ONLY; SET LOCAL TIME ZONE 'UTC'; SELECT jsonb_build_object('systemIdentifier',(SELECT system_identifier::text FROM pg_control_system()),'lastArchivedAt',(SELECT last_archived_time FROM pg_stat_archiver),'latestWriteAt',(SELECT max("createdAt") FROM "AuditEvent"),'pitrTarget',(SELECT to_char("createdAt",'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') FROM "AuditEvent" WHERE "createdAt" < now()-interval '5 minutes' ORDER BY "createdAt" DESC OFFSET 1 LIMIT 1),'startupParameters',(SELECT jsonb_object_agg(setting,current_setting(setting)) FROM (VALUES ('max_connections'),('max_worker_processes'),('max_wal_senders'),('max_prepared_transactions'),('max_locks_per_transaction')) s(setting))); COMMIT;`;
export const shellQuote=value=>"'"+value.replaceAll("'","'\\''")+"'";
/** Serialized into the remote read-only command; keep dependencies local to this function. */
function splitApplicationLayout(role, root=process.cwd()) {
 const fs=require('node:fs'),path=require('node:path');
 if(!['frontend','backend'].includes(role))throw Error('Invalid application service role.');
 const descriptor=JSON.parse(fs.readFileSync(path.join(root,'.service-build',role+'.json'),'utf8'));
 if(descriptor.version!==1 || typeof descriptor.directory!=='string' || !new RegExp('^\\.service-build/'+role+'-[A-Za-z0-9]+$').test(descriptor.directory))throw Error('Invalid application service descriptor.');
 const file=path.join(root,descriptor.directory,'.next/standalone',descriptor.directory,'.next/BUILD_ID');
 if(!fs.realpathSync(file).startsWith(fs.realpathSync(root)+path.sep))throw Error('Application build escaped its archive root.');
 const buildId=fs.readFileSync(file,'utf8').trim();
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(buildId))throw Error('Invalid application build identity.');
 return {serviceRole:role,project:descriptor.directory,buildId};
}
export function snapshotCommand(snapshot){
 if(['application','application-status'].includes(snapshot.kind)&&snapshot.serviceRole!==undefined){
  if(!['frontend','backend'].includes(snapshot.serviceRole))throw Error('Invalid application service role.');
  const layout='('+splitApplicationLayout.toString()+')('+JSON.stringify(snapshot.serviceRole)+')';
  if(snapshot.kind==='application-status')return 'cd /app && node -e '+shellQuote('const layout='+layout+';process.stdout.write(JSON.stringify({...layout,revision:process.env.RAILWAY_GIT_COMMIT_SHA}))');
  return 'set -eu; cd /app; project=$(node -e '+shellQuote('process.stdout.write('+layout+'.project)')+'); tar --exclude='+shellQuote('*/.next/cache')+' --exclude='+shellQuote('*/.next/server/route-cache')+' --exclude='+shellQuote('*/public/uploads')+' -czf - "$project" '+shellQuote('.service-build/'+snapshot.serviceRole+'.json')+' scripts package.json';
 }

 if(snapshot.kind==='redis')return "umask 077; temporary=$(mktemp /tmp/arena-recovery-redis.XXXXXX); trap 'rm -f \"$temporary\"' EXIT; export REDISCLI_AUTH=\"${REDISPASSWORD:-${REDIS_PASSWORD:-}}\"; redis-cli --rdb \"$temporary\" >&2 && cat \"$temporary\"";
 if(snapshot.kind==='postgres-status')return 'psql "$DATABASE_URL" -X -q -t -A -v ON_ERROR_STOP=1 -c '+shellQuote(postgresStatusSql);
 if(snapshot.kind==='application-status')return 'cd /app && node -e '+shellQuote("const fs=require('node:fs');process.stdout.write(JSON.stringify({revision:process.env.RAILWAY_GIT_COMMIT_SHA,buildId:fs.readFileSync('.next/BUILD_ID','utf8').trim()}))");
 if(snapshot.kind==='application')return "set -eu; cd /app; test -f .next/BUILD_ID; set -- .next node_modules public scripts prisma package.json package-lock.json next.config.mjs; if test -d src/lib/security; then set -- \"$@\" src/lib/security; fi; tar --exclude='.next/cache' --exclude='.next/standalone/public/uploads' --exclude='public/uploads' -czf - \"$@\"";
 if(snapshot.kind==='postgres')return 'pg_dump --format=custom --no-owner "$DATABASE_URL"';
 if(snapshot.kind==='files'&&snapshot.path?.startsWith('/')&&!snapshot.path.includes('..'))return `tar -czf - -C ${shellQuote(snapshot.path)} .`;
 throw new Error('Invalid recovery snapshot.');
}

export function recoveryStartupParameters(control, current={}) {
 const values={};for(const line of control.split('\n')){const match=line.match(/^([a-z_]+) setting:\s+(\d+)\s*$/);if(match)values[match[1]]=Number(match[2]);}
 const names={max_connections:'max_connections',max_worker_processes:'max_worker_processes',max_wal_senders:'max_wal_senders',max_prepared_transactions:'max_prepared_xacts',max_locks_per_transaction:'max_locks_per_xact'};
 return Object.entries(names).map(([setting,label])=>{if(values[label]===undefined)throw new Error('Required recovery parameter missing.');const count=Math.max(values[label],Number(current[setting]||0));if(!Number.isInteger(count)||count<0||count>100000)throw new Error('Invalid recovery parameter.');return `-c ${setting}=${count}`;}).join(' ');
}
