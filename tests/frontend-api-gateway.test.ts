import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createServer,type IncomingMessage} from 'node:http';
import vm from 'node:vm';
import ts from 'typescript';
import {gzipSync} from 'node:zlib';
import {withBackendOrigin} from './helpers/backend-origin';

function load(origin?:string,transport:typeof fetch=fetch) {
 const exports:any={};
 vm.runInNewContext(ts.transpileModule(readFileSync('src/lib/backend/api-gateway.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,withBackendOrigin({exports,process:{env:{VX4_BACKEND_ORIGIN:origin}},Headers,Response,URL,AbortSignal,fetch:transport,require:(name:string)=>{assert.equal(name,'server-only');return {};}}));
 return exports.forwardBackendApi as (request:Request)=>Promise<Response>;
}
test('frontend gateway preserves raw HTTP bodies, cookies, scopes, conditional reads and redirects without following providers',async()=>{
 const seen:{url:string|undefined,body:Buffer,headers:IncomingMessage['headers']}[]=[];
 let finishStream=()=>{};
 const server=createServer(async(req,res)=>{
  const chunks:Buffer[]=[];for await(const chunk of req)chunks.push(Buffer.from(chunk));seen.push({url:req.url,body:Buffer.concat(chunks),headers:req.headers});
  if(req.url==='/api/redirect'){res.writeHead(307,{location:`http://127.0.0.1:${(server.address() as any).port}/portal?next=login`});res.end();return;}
  if(req.url==='/api/external'){res.writeHead(303,{location:'https://payments.example.test/checkout'});res.end();return;}
  if(req.url==='/api/cached'){res.writeHead(304,{etag:'"fixture"'});res.end();return;}
  if(req.url==='/api/compressed'){const body=gzipSync('decoded fixture');res.writeHead(200,{'content-encoding':'gzip','content-length':String(body.length)});res.end(body);return;}
  if(req.url==='/api/stream'){finishStream=()=>res.end('last');res.writeHead(200,{'content-type':'text/event-stream'});res.write('first');return;}
  if(req.url==='/api/denied'){res.writeHead(403,{'content-type':'application/json'});res.end('{"error":"Sem acesso"}');return;}
  if(req.url==='/api/unsafe'){res.writeHead(302,{location:'javascript:alert(1)'});res.end();return;}
  res.writeHead(201,{'Content-Type':'application/octet-stream','Set-Cookie':['first=one; HttpOnly; Path=/','second=two; Secure; Path=/'],'X-Content-Type-Options':'nosniff'});res.end(Buffer.concat(chunks));
 });
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin=`http://127.0.0.1:${(server.address() as any).port}`;
 try {
  const forward=load(origin);
  const bytes=new Uint8Array([0,1,2,255,13,10]);
  const response=await forward(new Request('https://frontend.test/api/webhook?event=one&event=two',{method:'POST',headers:{'content-type':'multipart/form-data; boundary=exact','cookie':'session=fixture','authorization':'Bearer fixture','origin':'https://frontend.test','x-signature':'signature-fixture','idempotency-key':'same-operation','x-vx4-private':'forged','x-forwarded-host':'attacker.test','x-middleware-subrequest':'forged','next-action':'forged','accept-encoding':'zstd'},body:bytes}));
  assert.equal(response.status,201);assert.deepEqual(Buffer.from(await response.arrayBuffer()),Buffer.from(bytes));assert.deepEqual(seen[0].body,Buffer.from(bytes));
  assert.equal(seen[0].url,'/api/webhook?event=one&event=two');
  for(const [key,value] of Object.entries({'content-type':'multipart/form-data; boundary=exact',cookie:'session=fixture',authorization:'Bearer fixture',origin:'https://frontend.test','x-signature':'signature-fixture','idempotency-key':'same-operation'}))assert.equal(seen[0].headers[key],value);
  assert.equal(seen[0].headers['x-vx4-private'],undefined);assert.equal(seen[0].headers['x-forwarded-host'],undefined);
  assert.equal(seen[0].headers['x-middleware-subrequest'],undefined);assert.equal(seen[0].headers['next-action'],undefined);assert.equal(seen[0].headers['accept-encoding'],'identity');
  assert.deepEqual(response.headers.getSetCookie(),['first=one; HttpOnly; Path=/','second=two; Secure; Path=/']);assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  const redirect=await forward(new Request('https://frontend.test/api/redirect'));assert.equal(redirect.status,307);assert.equal(redirect.headers.get('location'),'https://frontend.test/portal?next=login');
  const external=await forward(new Request('https://frontend.test/api/external'));assert.equal(external.status,303);assert.equal(external.headers.get('location'),'https://payments.example.test/checkout');assert.equal(seen.length,3);
  const cached=await forward(new Request('https://frontend.test/api/cached',{headers:{'if-none-match':'"fixture"'}}));assert.equal(cached.status,304);assert.equal(cached.body,null);assert.equal(cached.headers.get('etag'),'"fixture"');assert.equal(seen[3].headers['if-none-match'],'"fixture"');
  const compressed=await forward(new Request('https://frontend.test/api/compressed'));assert.equal(await compressed.text(),'decoded fixture');assert.equal(compressed.headers.get('content-encoding'),null);assert.equal(compressed.headers.get('content-length'),null);
  const stream=await forward(new Request('https://frontend.test/api/stream'));const reader=stream.body!.getReader();assert.equal(new TextDecoder().decode((await reader.read()).value),'first');finishStream();assert.equal(new TextDecoder().decode((await reader.read()).value),'last');assert.equal((await reader.read()).done,true);
  const denied=await forward(new Request('https://frontend.test/api/denied'));assert.equal(denied.status,403);assert.deepEqual(await denied.json(),{error:'Sem acesso'});
  const unsafe=await forward(new Request('https://frontend.test/api/unsafe'));assert.equal(unsafe.status,503);assert.equal(unsafe.headers.get('location'),null);
 }finally{server.closeAllConnections();await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});
test('gateway has no local fallback and hides transport details when configuration or network fails',async()=>{
 let calls=0;const transport=(async()=>{calls++;throw Error('private-provider-and-database-details');}) as typeof fetch;
 for(const origin of [undefined,'file:///private','https://user:secret@backend.test','https://backend.test']) {
  const result=await load(origin,transport)(new Request('https://frontend.test/api/clients'));
  assert.equal(result.status,503);assert.doesNotMatch(await result.text(),/private|secret|provider|database/);
 }
 assert.equal(calls,1);
 const write=await load('https://backend.test',transport)(new Request('https://frontend.test/api/finance',{method:'POST'}));assert.equal(write.status,503);assert.match(await write.text(),/confirmar a operação.*Confira o resultado/);assert.equal(calls,2);
});
test('public gateway never exposes the internal audit service or forwards its credentials',async()=>{
 let calls=0;const forward=load('https://backend.test',(async()=>{calls++;return Response.json({});}) as typeof fetch);
 for(const path of ['/api/internal/frontend-audit','/api/%69nternal/frontend-audit','/api/internal%2Ffrontend-audit']) {
  const response=await forward(new Request('https://frontend.test'+path,{method:'POST',headers:{'x-vx4-audit-signature':'forged'}}));
  assert.equal(response.status,404);assert.equal(calls,0);
 }
});
