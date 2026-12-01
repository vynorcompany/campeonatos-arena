import { Readable } from 'node:stream';

// A snapshot process can produce valid-looking partial output and then fail.
// End-of-stream is not success until the child has closed with status zero.
export function successfulProcessStream(child) {
  if (!child || !child.stdout || typeof child.once !== 'function') throw new Error('Invalid snapshot process.');
  let completed = false;
  const result = new Promise((resolve) => {
    child.once('error', (error) => { completed = true; resolve({ error }); });
    child.once('close', (code, signal) => { completed = true; resolve({ code, signal }); });
  });
  async function* consume() {
    try {
      for await (const chunk of child.stdout) yield chunk;
      const end = await result;
      if (end.error || end.code !== 0 || end.signal) throw new Error('Recovery snapshot process failed.');
      if (child.recoverySetup && !(await child.recoverySetup)) throw new Error('Recovery snapshot setup failed.');
    } finally {
      // This is the child started for this snapshot, never an unrelated process.
      if (!completed) child.kill('SIGTERM');
    }
  }
  return Readable.from(consume());
}
