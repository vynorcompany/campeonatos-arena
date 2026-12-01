import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error deployment module
import { restoreVerifiedPoint } from '../services/recovery/restore-verified-point.mjs';

function fixture() {
  const first = { file: 'archive/db', key: 'ignored' }, second = { file: 'archive/config' }, object = { file: 'archive/object', key: 'original/key' };
  const point = { entries: new Map([['source:data', { file: 'archive/index' }], ['snapshot:db', first], ['configuration:app', second]]), sources: new Map([['data', new Map([['id', object]])]]) };
  const calls: any[] = [];
  const target = { async assertIsolated() { return true; }, async openComponent(name: string) { calls.push(['component', name]); return {}; }, async openSourceObject(source: string, key: string) { calls.push(['object', source, key]); return {}; } };
  const restore = async (x: any) => { calls.push(['read', x.key]); await x.openIsolatedSink(); };
  return { point, calls, target, restore };
}
test('restores all components and original source keys after loading the complete point', async () => {
  const f = fixture();
  const result = await restoreVerifiedPoint({ target: f.target, load: async () => f.point, restore: f.restore });
  assert.equal(result.components, 2); assert.equal(result.objects, 1);
  assert.deepEqual(f.calls, [['read', 'archive/db'], ['component', 'snapshot:db'], ['read', 'archive/config'], ['component', 'configuration:app'], ['read', 'archive/object'], ['object', 'data', 'original/key']]);
});
test('refuses a target that is not isolated and stops on a failed object', async () => {
  const f = fixture(); let loaded = false;
  await assert.rejects(restoreVerifiedPoint({ target: { ...f.target, assertIsolated: async () => false }, load: async () => { loaded = true; return f.point; }, restore: f.restore }), /not isolated/);
  assert.equal(loaded, false);
  await assert.rejects(restoreVerifiedPoint({ target: f.target, load: async () => f.point, restore: async (x: any) => { if (x.key === 'archive/config') throw Error('bad object'); await f.restore(x); } }), /bad object/);
  assert.equal(f.calls.some((x: any[]) => x[0] === 'object'), false);
});
