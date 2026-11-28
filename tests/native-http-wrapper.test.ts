import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {AsyncLocalStorage} from 'node:async_hooks';
import {createRequire} from 'node:module';
const {installNativeHttpWrapper}=createRequire(import.meta.url)('../scripts/lib/native-http-wrapper.cjs');

test('native HTTP wrapping preserves options and asynchronous request identity',async()=>{
 const original=http.createServer,context=new AsyncLocalStorage<string>();let wrapped=0;
 const restore=installNativeHttpWrapper((handle:any)=>{wrapped++;return(req:any,res:any)=>context.run(req.headers['x-fixture-id'],()=>handle(req,res));});
 const server=http.createServer({maxHeaderSize:16384},async(_req,res)=>{await new Promise(resolve=>setTimeout(resolve,5));res.end(context.getStore());});
 restore();restore();assert.equal(http.createServer,original);assert.equal(wrapped,1);
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const origin=`http://127.0.0.1:${(server.address() as any).port}`;
  const values=await Promise.all(['first','second'].map(async id=>(await fetch(origin,{headers:{'x-fixture-id':id}})).text()));
  assert.deepEqual(values,['first','second']);assert.equal(context.getStore(),undefined);
 }finally{server.closeAllConnections();await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});
