import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error deployment module
import { assessObjectReachability } from '../services/recovery/retention-reachability.mjs';

test('protects objects shared by retained and expired points', () => {
  const result = assessObjectReachability({ catalogComplete: true, retainedPointIds: ['new'], points: [
    { id: 'old', authenticated: true, objectCatalogComplete: true, objects: ['archive/shared', 'archive/old'] },
    { id: 'new', authenticated: true, objectCatalogComplete: true, objects: ['archive/shared', 'archive/new'] },
  ] });
  assert.deepEqual(result.eligibleObjects, ['archive/old']);
  assert.deepEqual(result.protectedObjects, ['archive/new', 'archive/shared']);
  assert.equal(result.deletionAuthorized, false);
});
test('fails closed for incomplete catalogs, unknown retained points and unsafe paths', () => {
  const point = { id: 'one', authenticated: true, objectCatalogComplete: true, objects: ['archive/a'] };
  assert.throws(() => assessObjectReachability({ catalogComplete: false, retainedPointIds: ['one'], points: [point] }));
  assert.throws(() => assessObjectReachability({ catalogComplete: true, retainedPointIds: ['other'], points: [point] }));
  assert.throws(() => assessObjectReachability({ catalogComplete: true, retainedPointIds: ['one'], points: [{ ...point, objectCatalogComplete: false }] }));
  assert.throws(() => assessObjectReachability({ catalogComplete: true, retainedPointIds: ['one'], points: [{ ...point, objects: ['archive/../a'] }] }));
});
