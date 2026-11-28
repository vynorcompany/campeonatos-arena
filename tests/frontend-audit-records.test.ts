import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {randomUUID,createHash} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
// @ts-expect-error Shared fixture module.
import {createAgencyPagesFixture,cleanupAgencyPagesFixture} from '../scripts/lib/backend-agency-pages-smoke.mjs';
// @ts-expect-error Shared restricted-role derivation.
import {authenticationDatabaseUrl} from '../scripts/lib/auth-database.mjs';
const {createFrontendAuditRecorder,FrontendAuditConflict}=createRequire(import.meta.url)('../scripts/lib/frontend-audit-records.cjs');
const url=process.env.ARENA_GOAL_TEST_DATABASE_URL || '';
const enabled=(()=>{try{const value=new URL(url);return value.hostname==='127.0.0.1'&&value.port==='55433'&&value.pathname==='/arena_goal';}catch{return false;}})();

test('frontend audit records derive identity under restricted roles, reject replay and cross-user/arena completion, and resolve new login cookies without persisting credentials',{skip:!enabled},async()=>{
 const admin=new PrismaClient({datasources:{db:{url}}}),operational=new URL(url);operational.username='arena_runtime';operational.password='fixture';operational.searchParams.set('connection_limit','1');
 const db=new PrismaClient({datasources:{db:{url:operational.href}}}),authDb=new PrismaClient({datasources:{db:{url:authenticationDatabaseUrl(operational.href)}}});
 const ids:string[]=[];let fixture:any;
 try {
  fixture=await createAgencyPagesFixture(admin);
  const record=createFrontendAuditRecorder({db,authDb,source:{SESSION_COOKIE_NAME:'padel_session',ARENA_COOKIE_NAME:'padel_arena'}}),headers=new Headers({cookie:fixture.viewer.cookie});
  const start={requestId:randomUUID(),stage:'REQUESTED',method:'GET',path:'/financeiro',operation:'PAGE_VIEW',publicAction:false};ids.push(start.requestId);
  await record(start,'current',headers);
  const row=await admin.auditEvent.findUniqueOrThrow({where:{id:start.requestId}});assert.equal(row.actorId,fixture.users[1].id);assert.equal(row.arenaId,fixture.arenas[0].id);
  await assert.rejects(record(start,'current',headers),FrontendAuditConflict);
  const complete={...start,stage:'RESPONDED',statusCode:200,elapsedMs:10,attachment:false,responseCookies:[]};
  await assert.rejects(record(complete,'other-key',headers),FrontendAuditConflict);
  await assert.rejects(record({...complete,path:'/another-page'},'current',headers),FrontendAuditConflict);
  await assert.rejects(record(complete,'current',new Headers({cookie:fixture.manager.cookie})),FrontendAuditConflict);
  await admin.arenaMember.create({data:{userId:fixture.users[1].id,arenaId:fixture.arenas[1].id,role:'VIEWER'}});
  const foreignHeaders=new Headers({cookie:`padel_session=${fixture.viewer.token}; padel_arena=${fixture.arenas[1].id}`});
  await assert.rejects(record(complete,'current',foreignHeaders),FrontendAuditConflict);
  const pending=await admin.auditEvent.findUniqueOrThrow({where:{id:start.requestId}});assert.equal(pending.actorId,fixture.users[1].id);assert.equal(pending.arenaId,fixture.arenas[0].id);assert.equal((pending.details as any).stage,'REQUESTED');
  const race=await Promise.allSettled([record(complete,'current',headers),record(complete,'current',headers)]);
  assert.equal(race.filter(value=>value.status==='fulfilled').length,1);assert.equal(race.filter(value=>value.status==='rejected'&&value.reason instanceof FrontendAuditConflict).length,1);
  await assert.rejects(record(complete,'current',headers),FrontendAuditConflict);
  const done=await admin.auditEvent.findUniqueOrThrow({where:{id:start.requestId}});assert.equal((done.details as any).stage,'RESPONDED');assert.equal((done.details as any).source,'HTTP');assert.equal((done.details as any).service,'frontend');assert.equal(JSON.stringify(done.details).includes(fixture.viewer.token),false);
  const login={...start,requestId:randomUUID(),method:'POST',path:'/login',operation:'ACTION:loginAction'};ids.push(login.requestId);
  await record(login,'current',new Headers());
  await record({...login,stage:'RESPONDED',statusCode:303,elapsedMs:20,attachment:false,responseCookies:[`padel_session=${fixture.viewer.token}; HttpOnly; Path=/`]},'current',new Headers());
  const identified=await admin.auditEvent.findUniqueOrThrow({where:{id:login.requestId}});assert.equal(identified.actorId,fixture.users[1].id);assert.equal(identified.arenaId,fixture.arenas[0].id);assert.equal(JSON.stringify(identified.details).includes(fixture.viewer.token),false);
  assert.equal(await db.auditEvent.findUnique({where:{id:login.requestId}}),null,'Transaction-local audit scope must not leak to the next request');
  const raw=randomUUID()+randomUUID(),token=createHash('sha256').update(raw).digest('hex');
  await admin.session.create({data:{userId:fixture.users[1].id,token,expiresAt:new Date(Date.now()+60000)}});
  const logout={...start,requestId:randomUUID(),method:'POST',path:'/logout',operation:'ACTION:logoutAction'};ids.push(logout.requestId);
  const originalHeaders=new Headers({cookie:`padel_session=${raw}; padel_arena=${fixture.arenas[0].id}`});
  await record(logout,'current',originalHeaders);await admin.session.delete({where:{token}});
  await record({...logout,stage:'RESPONDED',statusCode:303,elapsedMs:10,attachment:false,responseCookies:[]},'current',originalHeaders);
  const revoked=await admin.auditEvent.findUniqueOrThrow({where:{id:logout.requestId}});assert.equal(revoked.actorId,fixture.users[1].id);assert.equal((revoked.details as any).stage,'RESPONDED');assert.equal(JSON.stringify(revoked.details).includes(raw),false);
 }finally{await admin.auditEvent.deleteMany({where:{id:{in:ids}}});if(fixture)await cleanupAgencyPagesFixture(admin,fixture);await Promise.all([db.$disconnect(),authDb.$disconnect()]);await admin.$disconnect();}
});
