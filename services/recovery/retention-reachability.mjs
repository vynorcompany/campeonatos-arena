// Assess only authenticated, complete catalogs. An object shared with even one
// retained point is never a candidate. This module performs no storage writes.
export function assessObjectReachability({ points, retainedPointIds, catalogComplete }) {
  if (catalogComplete !== true || !Array.isArray(points) || !points.length || !Array.isArray(retainedPointIds) || !retainedPointIds.length) throw new Error('Complete authenticated points and retained points are required.');
  const retained = new Set(retainedPointIds);
  if (retained.size !== retainedPointIds.length || retainedPointIds.some((id) => typeof id !== 'string' || !id)) throw new Error('Invalid retained points.');
  const ids = new Set(), protectedObjects = new Set(), expiredObjects = new Set();
  for (const point of points) {
    if (!point || typeof point.id !== 'string' || !point.id || ids.has(point.id) || point.authenticated !== true || point.objectCatalogComplete !== true || !Array.isArray(point.objects) || !point.objects.length) throw new Error('Invalid or incomplete recovery point.');
    ids.add(point.id);
    const target = retained.has(point.id) ? protectedObjects : expiredObjects;
    for (const file of point.objects) {
      if (typeof file !== 'string' || !file || file.startsWith('/') || file.split('/').some((part) => !part || part === '.' || part === '..')) throw new Error('Invalid recovery object reference.');
      target.add(file);
    }
  }
  if ([...retained].some((id) => !ids.has(id))) throw new Error('Retained recovery point missing from catalog.');
  return { protectedObjects: [...protectedObjects].sort(), eligibleObjects: [...expiredObjects].filter((file) => !protectedObjects.has(file)).sort(), deletionAuthorized: false };
}
