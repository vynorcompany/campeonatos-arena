import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
// @ts-expect-error deployment module
import { sshStreamTransport } from '../services/recovery/ssh-stream-transport.mjs';
// @ts-expect-error deployment module
import { successfulProcessStream } from '../services/recovery/successful-process-stream.mjs';

async function consume(stream: AsyncIterable<Buffer>) { const chunks = []; for await (const chunk of stream) chunks.push(Buffer.from(chunk)); return Buffer.concat(chunks).toString(); }
test('passes SSH configuration through a pipe and verifies host keys', async () => {
  let args: string[] = [];
  const transport = sshStreamTransport({ knownHosts: '/synthetic/known-hosts', getConfig: async () => 'synthetic configuration', spawn: (_program: string, a: string[]) => {
    args = a;
    return spawn(process.execPath, ['-e', "const f=require('node:fs');process.stdout.write(f.readFileSync(0))"], { stdio: ['pipe', 'pipe', 'ignore'] });
  } });
  const child = await transport.start('read-only-command', { serviceId: 'synthetic' });
  assert.equal(await consume(successfulProcessStream(child)), 'synthetic configuration');
  assert.ok(args.some((arg) => arg.includes('/dev/stdin'))); assert.ok(args.includes('StrictHostKeyChecking=yes')); assert.ok(args.includes('UserKnownHostsFile=/synthetic/known-hosts'));
});
test('real OpenSSH reads configuration from the anonymous pipe without connecting', async () => {
  const transport = sshStreamTransport({ knownHosts: '/synthetic/known-hosts', getConfig: async () => 'Host arena-recovery\n  HostName 127.0.0.1\n  User synthetic\n', spawn: (_program: string, args: string[], options: any) => {
    const modified = [...args]; modified[1] = modified[1].replace('ssh -T ', 'ssh -G ');
    return spawn('bash', modified, options);
  } });
  const child = await transport.start('read-only-command', { serviceId: 'synthetic' });
  const output = await consume(successfulProcessStream(child));
  assert.match(output, /^hostname 127\.0\.0\.1$/m);
});
test('rejects relative host key paths and empty configurations', async () => {
  assert.throws(() => sshStreamTransport({ knownHosts: 'relative', getConfig: async () => '' }), /Invalid/);
  const transport = sshStreamTransport({ knownHosts: '/synthetic/known-hosts', getConfig: async () => '' });
  await assert.rejects(transport.start('read', {}), /Invalid SSH configuration/);
});
