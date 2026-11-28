const { randomUUID } = require('node:crypto');
const { shouldAudit, requestUrl, operationOf, publicArenaSlug } = require('./http-audit-context.cjs');

/** The frontend records HTTP lifecycle through a signed backend contract, never a DB client. */
function createRemoteAuditedHandler(handle, { origin, signer, manifest = {}, fetcher = fetch, cookieNames = ['padel_session', 'padel_arena', 'arena_player_session'], onError = value => console.error('Falha ao atualizar a auditoria da requisição.', value) }) {
  let base;
  try { base = new URL(origin); } catch { throw Error('Invalid audit backend origin'); }
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash || base.pathname !== '/' || typeof signer !== 'function') throw Error('Invalid audit backend configuration');
  const pending = new Set();
  const report = stage => { try { onError({ stage }); } catch {} };
  async function post(input, credentials) {
    const body = JSON.stringify(input), headers = new Headers(credentials);
    headers.set('content-type', 'application/json');headers.set('accept', 'application/json');
    for (const [name, value] of Object.entries(signer(Buffer.from(body), headers))) headers.set(name, value);
    const response = await fetcher(new URL('/api/internal/frontend-audit', base), { method: 'POST', headers, body, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15_000) });
    if (!response.ok) { await response.body?.cancel(); throw Error('Audit acknowledgement failed'); }
    const result = await response.json();
    if (result?.recorded !== true || result.requestId !== input.requestId) throw Error('Audit acknowledgement failed');
  }
  const handler = async (req, res) => {
    if (!shouldAudit(req)) return handle(req, res);
    const credentials = new Headers();
    for (const name of ['cookie', 'authorization', 'x-cron-secret']) if (req.headers[name]) credentials.set(name, String(req.headers[name]));
    const url = requestUrl(req), started = Date.now(), action = manifest.node?.[String(req.headers['next-action'] || '')]?.filename || '';
    const arenaSlug = publicArenaSlug(url);
    const common = { requestId: randomUUID(), method: req.method || 'GET', path: url.pathname, operation: operationOf(req, manifest), publicAction: /(?:^|\/)(?:public-[^/]+|player-auth)\.ts$/.test(action), ...(arenaSlug ? { arenaSlug } : {}) };
    try { await post({ ...common, stage: 'REQUESTED' }, credentials); }
    catch { res.statusCode = 503;res.setHeader('Content-Type', 'text/plain; charset=utf-8');res.end('Não foi possível registrar a solicitação. Tente novamente.');report('REQUESTED');return; }
    let finished = false;
    const complete = async aborted => {
      if (finished) return;finished = true;
      try {
        const issued = res.getHeader('set-cookie');
        const responseCookies = (Array.isArray(issued) ? issued : issued ? [String(issued)] : []).map(String).filter(value => cookieNames.includes(value.slice(0, value.indexOf('=')).trim()));
        await post({ ...common, stage: aborted ? 'INTERRUPTED' : 'RESPONDED', statusCode: res.statusCode, elapsedMs: Math.max(0, Date.now() - started), attachment: /attachment/i.test(String(res.getHeader('content-disposition') || '')), responseCookies }, credentials);
      } catch { report('COMPLETION'); }
    };
    const track = aborted => { const operation = complete(aborted);pending.add(operation);void operation.finally(() => pending.delete(operation));return operation; };
    res.once('finish', () => { void track(false); });
    res.once('close', () => { if (!res.writableFinished) void track(true); });
    if (req.aborted || res.destroyed) { await track(true);return; }
    try { return await handle(req, res); }
    catch {
      if (!res.headersSent) { res.statusCode = 500;res.setHeader('Content-Type', 'text/plain; charset=utf-8'); }
      await track(true);if (!res.writableEnded) res.end('Não foi possível concluir a solicitação.');
    }
  };
  handler.flush = () => Promise.allSettled([...pending]);
  return handler;
}
module.exports = { createRemoteAuditedHandler };
