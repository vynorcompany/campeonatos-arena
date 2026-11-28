import 'server-only';
import {requiredBackendOrigin} from '@/lib/backend/required-origin';

const hopHeaders=['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade'];
function transportHeaders(source:Headers) {
 const headers=new Headers(source);
 for(const name of (source.get('connection') || '').split(','))if(name.trim())headers.delete(name.trim());
 for(const name of hopHeaders)headers.delete(name);
 return headers;
}

/** Stream API traffic to the deployment-controlled backend; never execute domain code here. */
export async function forwardBackendApi(request:Request):Promise<Response> {
 try {
  const incoming=new URL(request.url),origin=requiredBackendOrigin();
  if(decodeURIComponent(incoming.pathname).startsWith('/api/internal/'))return Response.json({error:'Não encontrado.'},{status:404,headers:{'Cache-Control':'no-store'}});
  if(!incoming.pathname.startsWith('/api/') || incoming.pathname.includes('\\'))throw Error('Invalid API path');
  const target=new URL(incoming.pathname+incoming.search,origin);
  if(target.origin!==origin || !target.pathname.startsWith('/api/'))throw Error('Invalid API path');
  const headers=transportHeaders(request.headers);
  for(const name of ['host','content-length','forwarded','x-forwarded-host','x-forwarded-proto','x-forwarded-for'])headers.delete(name);
  for(const name of [...headers.keys()])if(['x-middleware-','x-nextjs-','x-invoke-','x-forwarded-','x-vx4-','next-router-'].some(prefix=>name.startsWith(prefix)) || ['next-action','next-url','rsc','x-matched-path'].includes(name))headers.delete(name);
  headers.set('accept-encoding','identity');
  const options:RequestInit & {duplex?:'half'}={method:request.method,headers,cache:'no-store',redirect:'manual'};
  if(!['GET','HEAD'].includes(request.method) && request.body){options.body=request.body;options.duplex='half';}
  const upstream=await fetch(target,{...options,signal:AbortSignal.any([request.signal,AbortSignal.timeout(450_000)])}),responseHeaders=transportHeaders(upstream.headers);
  // Node fetch decodes compressed bodies; its original wire-length/encoding
  // must not describe the decoded stream returned to the browser.
  responseHeaders.delete('content-length');responseHeaders.delete('content-encoding');
  const location=upstream.headers.get('location');
  if(location){const url=new URL(location,target);if(!['http:','https:'].includes(url.protocol) || url.username || url.password){await upstream.body?.cancel();throw Error('Invalid redirect');}if(url.origin===origin)responseHeaders.set('location',new URL(url.pathname+url.search+url.hash,incoming.origin).href);}
  const cookies=upstream.headers.getSetCookie();
  responseHeaders.delete('set-cookie');for(const cookie of cookies)responseHeaders.append('set-cookie',cookie);
  if(!responseHeaders.has('cache-control'))responseHeaders.set('cache-control','private, no-store');
  return new Response(request.method==='HEAD' || [204,205,304].includes(upstream.status)?null:upstream.body,{status:upstream.status,statusText:upstream.statusText,headers:responseHeaders});
 }catch {
  const error=['GET','HEAD','OPTIONS'].includes(request.method)?'Não foi possível acessar o serviço. Tente novamente.':'Não foi possível confirmar a operação. Confira o resultado antes de reenviar.';
  return Response.json({error},{status:503,headers:{'Cache-Control':'private, no-store'}});
 }
}
