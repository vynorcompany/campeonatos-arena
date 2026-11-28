const { createHash } = require('node:crypto');
const { AsyncLocalStorage } = require('node:async_hooks');
const requestContext = globalThis[Symbol.for('arena.http-audit.context')] ||= new AsyncLocalStorage();

const digest = value => createHash('sha256').update(value).digest('hex');
function cookiesOf(value) {
  const values = new Map();
  for (const part of String(value || '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0) { try { values.set(part.slice(0, at).trim(), decodeURIComponent(part.slice(at + 1).trim())); } catch {} }
  }
  return values;
}
function requestUrl(req) {
  try { return new URL(req.url || '/', 'http://audit.invalid'); }
  catch { return new URL('/invalid-request', 'http://audit.invalid'); }
}
function shouldAudit(req) {
  const path = requestUrl(req).pathname;
  return !path.startsWith('/_next/') && path !== '/api/health' && path !== '/favicon.ico' &&
    req.headers['next-router-prefetch'] !== '1' && req.headers.purpose !== 'prefetch';
}
function operationOf(req, manifest) {
  const reference = String(req.headers['next-action'] || '');
  if (reference && Object.hasOwn(manifest.node || {}, reference)) return `ACTION:${manifest.node[reference].exportedName}`;
  const path = requestUrl(req).pathname;
  return path.startsWith('/api/') ? `API:${req.method || 'GET'}` : req.method === 'GET' ? 'PAGE_VIEW' : `REQUEST:${req.method || 'POST'}`;
}
function publicArenaSlug(url) {
  const segments = url.pathname.split('/').filter(Boolean);
  const queryArena = url.searchParams.get('arena');
  if (queryArena) return queryArena;
  const value = (['classificacao', 'reservar', 'checkin'].includes(segments[0]) ? segments[1] :
      segments[0] === 'api' && ['reservar', 'checkin'].includes(segments[1]) ? segments[2] :
      segments[1] === 'portaldoatleta' ? segments[0] : null);
  try { return value ? decodeURIComponent(value) : null; } catch { return null; }
}

module.exports = { digest, cookiesOf, requestUrl, shouldAudit, operationOf, publicArenaSlug, requestContext };
