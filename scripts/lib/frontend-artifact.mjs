import {existsSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {resolve,relative,join,sep} from 'node:path';

export function recordFrontendBuild(root,target) {
 const directory=relative(realpathSync(root),realpathSync(target)).split(sep).join('/');
 if(!/^\.service-build\/frontend-[A-Za-z0-9]+$/.test(directory))throw Error('Invalid frontend build directory.');
 if(!existsSync(join(target,'.next/standalone/runtime/frontend-native-entry.mjs')))throw Error('Frontend runtime artifact missing.');
 writeFileSync(join(root,'.service-build/frontend.json'),JSON.stringify({version:1,directory}));
}
export function readFrontendBuild(root) {
 const value=JSON.parse(readFileSync(join(root,'.service-build/frontend.json'),'utf8'));
 if(value.version!==1 || typeof value.directory!=='string' || !/^\.service-build\/frontend-[A-Za-z0-9]+$/.test(value.directory))throw Error('Invalid frontend build manifest.');
 const directory=resolve(root,value.directory);
 if(!realpathSync(directory).startsWith(realpathSync(root)+sep))throw Error('Frontend artifact escaped project root.');
 return directory;
}
