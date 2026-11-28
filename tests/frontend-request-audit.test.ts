import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {generateKeyPairSync} from 'node:crypto';
import {createServer} from 'node:http';
const require=createRequire(import.meta.url),{createRemoteAuditedHandler}=require('../scripts/lib/frontend-request-audit.cjs'),{createAuditSigner,createAuditVerifier}=require('../scripts/lib/frontend-audit-signature.cjs');
const pair=generateKeyPairSync('ed25519'),signer=createAuditSigner('fixture',pair.privateKey.export({format:'der',type:'pkcs8'}).toString('base64')),verify=createAuditVerifier(JSON.stringify({fixture:pair.publicKey.export({format:'der',type:'spki'}).toString('base64')}));

test('frontend audit blocks execution without backend acknowledgement and sends only signed lifecycle metadata',async()=>{
 let allowed=false,handled=0;const messages:any[]=[],failures:any[]=[];
 const audited=createRemoteAuditedHandler((_req:any,res:any)=>{handled++;res.setHeader('set-cookie',['arena_player_session=issued; HttpOnly; Path=/','tracking=do-not-forward']);res.end('served');},{origin:'https://backend.test',signer,onError:(failure:any)=>failures.push(failure),fetcher:async(url:URL,options:any)=>{
  assert.equal(url.pathname,'/api/internal/frontend-audit');assert.equal(options.redirect,'error');assert.ok(options.signal instanceof AbortSignal);assert.equal(verify(Buffer.from(options.body),options.headers),'fixture');
  const input=JSON.parse(options.body);messages.push(input);if(!allowed)return Response.json({error:'private SQL credential'},{status:503});return Response.json({recorded:true,requestId:input.requestId});
 }});
 const server=createServer(audited);await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const base=`http://127.0.0.1:${(server.address() as any).port}`;
 try {
  const denied=await fetch(base+'/portal?arena=public-arena&token=never-log-this',{headers:{cookie:'session=private-token'}});assert.equal(denied.status,503);assert.equal(handled,0);assert.doesNotMatch(await denied.text(),/SQL|credential/);assert.equal(failures[0].stage,'REQUESTED');
  allowed=true;const response=await fetch(base+'/portal?arena=public-arena&token=never-log-this',{headers:{cookie:'session=private-token'}});assert.equal(response.status,200);assert.equal(await response.text(),'served');await audited.flush();
  assert.equal(handled,1);assert.equal(messages.length,3);assert.equal(messages[1].stage,'REQUESTED');assert.equal(messages[2].stage,'RESPONDED');assert.equal(messages[1].requestId,messages[2].requestId);assert.equal(messages[2].path,'/portal');assert.equal(messages[2].arenaSlug,'public-arena');assert.deepEqual(messages[2].responseCookies,['arena_player_session=issued; HttpOnly; Path=/']);assert.equal(JSON.stringify(messages).includes('never-log-this'),false);assert.equal(JSON.stringify(messages).includes('private-token'),false);assert.equal(JSON.stringify(failures).includes('private'),false);
  const before=messages.length;assert.equal((await fetch(base+'/api/health')).status,200);assert.equal(messages.length,before);
 }finally{server.closeAllConnections();await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));await audited.flush();}
});

test('frontend audit rejects malformed acknowledgements before executing the application',async()=>{
 for(const acknowledgement of [{recorded:false},{recorded:true,requestId:'another-request'},null]){
  let handled=false;
  const audited=createRemoteAuditedHandler(()=>{handled=true;},{origin:'https://backend.test',signer,onError:()=>{},fetcher:async()=>Response.json(acknowledgement)});
  const {EventEmitter}=await import('node:events');const res:any=new EventEmitter();let body='';res.setHeader=()=>{};res.end=(value:string)=>{body=value;};
  await audited({method:'GET',url:'/portal',headers:{host:'portal.test'}},res);
  assert.equal(handled,false);assert.equal(res.statusCode,503);assert.match(body,/registrar/);
 }
});

test('frontend audit finalizes interrupted requests once and redacts completion failures',async()=>{
 const {EventEmitter}=await import('node:events');
 for(const throws of [false,true]){
  const messages:any[]=[],failures:any[]=[];
  const audited=createRemoteAuditedHandler((_req:any,res:any)=>{if(throws)throw Error('secret provider credential');res.emit('close');res.emit('close');},{origin:'https://backend.test',signer,onError:(value:any)=>failures.push(value),fetcher:async(_url:URL,options:any)=>{
   const input=JSON.parse(options.body);messages.push(input);
   if(input.stage!=='REQUESTED')throw Error('secret database connection');
   return Response.json({recorded:true,requestId:input.requestId});
  }});
  const res:any=new EventEmitter();res.statusCode=200;res.getHeader=()=>undefined;res.setHeader=()=>{};res.end=()=>{res.writableEnded=true;res.emit('finish');};
  await audited({method:'GET',url:'/portal',headers:{host:'portal.test'}},res);await audited.flush();
  assert.deepEqual(messages.map(value=>value.stage),['REQUESTED','INTERRUPTED']);
  assert.equal(messages[0].requestId,messages[1].requestId);assert.deepEqual(failures,[{stage:'COMPLETION'}]);assert.doesNotMatch(JSON.stringify(failures),/secret|database|credential/);
  if(throws)assert.equal(res.statusCode,500);
 }
});
