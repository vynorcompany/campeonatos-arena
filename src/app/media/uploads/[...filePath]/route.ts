import {requiredBackendOrigin} from '@/lib/backend/required-origin';
export const runtime='nodejs';

/** Public image gateway. Files and object-storage credentials live only in the API. */
export async function GET(_:Request,props:{params:Promise<{filePath:string[]}>}) {
 const {filePath}=await props.params;
 if(!Array.isArray(filePath)||!filePath.length||filePath.length>20||filePath.some(part=>!part||part==='.'||part==='..'||part.length>255||/[\\/\0]/.test(part))) {
  return new Response('Arquivo não encontrado.',{status:404});
 }
 try {
  const response=await fetch(new URL(`/api/media/uploads/${filePath.map(encodeURIComponent).join('/')}`,requiredBackendOrigin()),{
   method:'GET',headers:{Accept:'image/*'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000),
  });
  const headers=new Headers();
  for(const name of ['content-type','content-length','cache-control','etag','last-modified','content-security-policy','x-content-type-options']) {
   const value=response.headers.get(name);if(value)headers.set(name,value);
  }
  headers.set('X-Content-Type-Options','nosniff');
  if(!headers.has('cache-control'))headers.set('Cache-Control','no-store');
  return new Response(response.body,{status:response.status,headers});
 }catch{return new Response('Não foi possível carregar o arquivo.',{status:503,headers:{'Cache-Control':'no-store'}});}
}
