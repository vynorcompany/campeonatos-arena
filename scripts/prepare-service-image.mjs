import {resolve} from 'node:path';
import {prepareServiceImage} from './lib/service-image.mjs';
const [, ,role,destination]=process.argv;
if(!destination)throw Error('A final service image directory is required.');
const result=prepareServiceImage(resolve('.'),role,destination);
console.log(JSON.stringify({role:result.role,files:result.files,entry:result.entry}));
