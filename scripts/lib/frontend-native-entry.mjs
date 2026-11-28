import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';
import {startFrontendRuntime} from './frontend-native-runtime.mjs';
try { startFrontendRuntime(dirname(dirname(fileURLToPath(import.meta.url)))); }
catch { console.error('Não foi possível iniciar o frontend independente. Confira a configuração do serviço.');process.exitCode=1; }
