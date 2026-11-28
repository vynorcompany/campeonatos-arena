import ts from 'typescript';
import {readdirSync,readFileSync,existsSync,realpathSync} from 'node:fs';
import {resolve,join,relative,dirname,sep} from 'node:path';

const privatePackages=new Set(['@prisma/client','prisma','bcryptjs','@aws-sdk/client-s3','pdf-parse','pdfjs-dist','@napi-rs/canvas']);
const privateFiles=new Set(['src/lib/prisma.ts','src/lib/arena-database.ts','src/lib/rls.ts','src/lib/env.ts','src/lib/auth/database.ts','src/lib/auth/account-email.ts','src/lib/uploads.ts','src/lib/backend/instrumentation.ts','src/lib/finance/payslip-file.ts']);
const sensitiveEnvironment=/(?:DATABASE|SECRET|TOKEN|PASSWORD|API_KEY|R2_ACCESS_KEY|RESEND_|MERCADO_PAGO_|EVOLUTION_API|WHATSAPP_CLOUD_)/;
const isEnvironment=node=>ts.isPropertyAccessExpression(node)&&node.name.text==='env'&&ts.isIdentifier(node.expression)&&node.expression.text==='process';

/** Source dependency audit; artifact contents and runtime credentials need separate checks. */
export function auditFrontendImports(directory=resolve('.'),{additionalRoots=[]}={}) {
 const root=realpathSync(resolve(directory));
 const config=ts.readConfigFile(join(root,'tsconfig.json'),ts.sys.readFile);
 if(config.error)throw Error('Frontend audit requires a readable tsconfig.');
 const options=ts.parseJsonConfigFileContent(config.config,ts.sys,root).options;
 function files(directory) {
  return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(join(directory,entry.name)):/\.[cm]?[jt]sx?$/.test(entry.name)?[join(directory,entry.name)]:[]);
 }
 const roots=files(join(root,'src/app')).filter(file=>!file.startsWith(join(root,'src/app/api')+sep)).concat(['src/middleware.ts','src/instrumentation.ts','src/instrumentation-client.ts'].map(file=>join(root,file)).filter(existsSync),additionalRoots);
 const parents=new Map(roots.map(file=>[file,null])),queue=[...roots],violations=[],environmentNames=new Set(),externalPackages=new Set();
 const local=file=>relative(root,file).split(sep).join('/');
 function witness(file) {const path=[];for(let current=file;current;current=parents.get(current))path.push(local(current));return path.reverse();}
 while(queue.length) {
  const file=queue.shift(),name=local(file);
  if(!realpathSync(file).startsWith(root+sep)){violations.push({kind:'external-source',file:name,path:witness(file)});continue;}
  if(privateFiles.has(name)||name.startsWith('src/lib/backend/services/'))violations.push({kind:'private-module',file:name,path:witness(file)});
  const source=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,file.endsWith('x')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  function add(specifier) {
   if(!specifier.startsWith('.') && !specifier.startsWith('@/') && !specifier.startsWith('node:'))externalPackages.add(specifier.startsWith('@')?specifier.split('/').slice(0,2).join('/'):specifier.split('/')[0]);
   if(specifier.endsWith('.css')) {
    const asset=specifier.startsWith('@/')?join(root,'src',specifier.slice(2)):resolve(dirname(file),specifier);
    if(existsSync(asset)&&realpathSync(asset).startsWith(root+sep))return;
   }
   if([...privatePackages].some(name=>specifier===name || specifier.startsWith(name+'/')))violations.push({kind:'private-package',file:name,specifier,path:witness(file)});
   const target=ts.resolveModuleName(specifier,file,options,ts.sys).resolvedModule?.resolvedFileName;
   if(!target){if(specifier.startsWith('@/')||specifier.startsWith('.'))violations.push({kind:'unresolved-source',file:name,specifier,path:witness(file)});return;}
   if(target.includes(`${sep}node_modules${sep}`)||!/\.[cm]?[jt]sx?$/.test(target))return;
   if(!target.startsWith(root+sep)){violations.push({kind:'external-source',file:name,specifier,path:witness(file)});return;}
   if(!parents.has(target)){parents.set(target,file);queue.push(target);}
  }
  function env(name) {environmentNames.add(name);if(sensitiveEnvironment.test(name))violations.push({kind:'private-environment',file:local(file),name,path:witness(file)});}
  function visit(node) {
   if(ts.isImportDeclaration(node)) {
    const clause=node.importClause;
    if(clause?.isTypeOnly)return;
    if(clause&&!clause.name&&clause.namedBindings&&ts.isNamedImports(clause.namedBindings)&&clause.namedBindings.elements.length&&clause.namedBindings.elements.every(item=>item.isTypeOnly))return;
    add(node.moduleSpecifier.text);return;
   }
   if(ts.isExportDeclaration(node)&&node.moduleSpecifier) {
    if(node.isTypeOnly)return;
    if(node.exportClause&&ts.isNamedExports(node.exportClause)&&node.exportClause.elements.length&&node.exportClause.elements.every(item=>item.isTypeOnly))return;
    add(node.moduleSpecifier.text);return;
   }
   if(ts.isImportTypeNode(node))return;
   if(ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(node.expression)&&node.expression.text==='require'))) {
    const argument=node.arguments[0];
    if(argument&&ts.isStringLiteralLike(argument))add(argument.text);
    else violations.push({kind:'opaque-import',file:name,path:witness(file)});
   }
   if(ts.isPropertyAccessExpression(node)&&isEnvironment(node.expression))env(node.name.text);
   if(ts.isElementAccessExpression(node)&&isEnvironment(node.expression)) {
    if(node.argumentExpression&&ts.isStringLiteralLike(node.argumentExpression))env(node.argumentExpression.text);
    else violations.push({kind:'opaque-environment',file:name,path:witness(file)});
   }
   ts.forEachChild(node,visit);
  }visit(source);
 }
 return {rootCount:roots.length,moduleCount:parents.size,environmentNames:[...environmentNames].sort(),externalPackages:[...externalPackages].sort(),violations};
}
