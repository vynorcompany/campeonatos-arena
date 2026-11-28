const { scoped, resolveActor } = require('../request-audit.cjs');
const { credentialFingerprint } = require('./frontend-audit-signature.cjs');
class FrontendAuditConflict extends Error {}
function assertBinding(current, input, keyId, fingerprint) {
  const metadata = current?.details;
  if (!current || metadata?.service !== 'frontend' || metadata.frontendKeyId !== keyId || metadata.credentialFingerprint !== fingerprint || metadata.stage !== 'REQUESTED' || metadata.path !== input.path || metadata.method !== input.method || metadata.publicAction !== input.publicAction || metadata.arenaSlug !== (input.arenaSlug || null) || current.action !== input.operation) throw new FrontendAuditConflict();
}
function createFrontendAuditRecorder({ db, authDb, source = process.env }) {
  return async (input, keyId, headers) => {
    const request = {
      url: input.path + (input.arenaSlug ? `?arena=${encodeURIComponent(input.arenaSlug)}` : ''),
      method: input.method,
      headers: Object.fromEntries(['cookie', 'authorization', 'x-cron-secret'].map(name => [name, headers.get(name) || ''])),
    };
    const fingerprint = credentialFingerprint(headers);
    const details = { source: 'HTTP', service: 'frontend', frontendKeyId: keyId, credentialFingerprint: fingerprint, method: input.method, path: input.path, publicAction: input.publicAction, arenaSlug: input.arenaSlug || null, stage: input.stage };
    if (input.stage === 'REQUESTED') {
      const actor = await resolveActor(db, request, source, [], input.publicAction, authDb);
      try {
        await scoped(db, actor.arenaId, tx => tx.auditEvent.create({ data: { id: input.requestId, ...actor, action: input.operation, entityId: input.requestId, details } }), input.requestId);
      } catch (error) { if (error?.code === 'P2002') throw new FrontendAuditConflict(); throw error; }
      return;
    }
    const original = await scoped(db, null, tx => tx.auditEvent.findUnique({ where: { id: input.requestId } }), input.requestId);
    assertBinding(original, input, keyId, fingerprint);
    // A logout may have revoked the original session. Bind completion to the
    // captured credential fingerprint and keep the identity verified at start.
    const actor = { arenaId: original.arenaId, actorId: original.actorId, actorName: original.actorName };
    // Resolve a newly issued identity outside the row-lock transaction; nested pool acquisition
    // must never block every audit completion while all pool slots are held.
    const identified = actor.actorId === 'ANONYMOUS' && input.responseCookies.length ? await resolveActor(db, request, source, input.responseCookies, input.publicAction, authDb) : actor;
    await scoped(db, actor.arenaId, async tx => {
      await tx.$queryRaw`SELECT "id" FROM "AuditEvent" WHERE "id" = ${input.requestId} FOR UPDATE`;
      const current = await tx.auditEvent.findUnique({ where: { id: input.requestId } });
      assertBinding(current, input, keyId, fingerprint);
      if (current.actorId !== actor.actorId || current.arenaId !== actor.arenaId) throw new FrontendAuditConflict();
      const finalActor = current.actorId === 'ANONYMOUS' ? { ...identified, arenaId: current.arenaId || identified.arenaId } : actor;
      await tx.auditEvent.update({ where: { id: input.requestId }, data: { ...finalActor, details: { ...details, statusCode: input.statusCode, elapsedMs: input.elapsedMs, attachment: input.attachment, affectedArenaCount: 0 } } });
    }, input.requestId);
  };
}
module.exports = { createFrontendAuditRecorder, FrontendAuditConflict };
