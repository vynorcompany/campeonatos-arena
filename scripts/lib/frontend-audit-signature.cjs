const { createHash, createPrivateKey, createPublicKey, sign, verify } = require('node:crypto');
const keyIdPattern = /^[A-Za-z0-9_-]{1,64}$/;
const hash = value => createHash('sha256').update(value).digest('hex');
const credentials = headers => JSON.stringify(['cookie', 'authorization', 'x-cron-secret'].map(name => headers.get(name) || ''));
const credentialFingerprint = headers => hash('VX4-FRONTEND-AUDIT-CREDENTIALS-V1\n' + credentials(headers));
const message = (time, id, headers, body) => Buffer.from(`VX4-FRONTEND-AUDIT-V1\n${time}\n${id}\n${hash(credentials(headers))}\n${hash(body)}`);
function der(value) {
  if (typeof value !== 'string' || value.length > 8192) throw Error('Invalid audit key configuration');
  const text = value.trim(), bytes = Buffer.from(text, 'base64');
  if (!bytes.length || bytes.toString('base64') !== text) throw Error('Invalid audit key configuration');
  return bytes;
}
function createAuditSigner(id, encodedPrivateKey) {
  if (typeof id !== 'string' || !keyIdPattern.test(id)) throw Error('Invalid audit key configuration');
  let key;
  try { key = createPrivateKey({ key: der(encodedPrivateKey), format: 'der', type: 'pkcs8' }); }
  catch { throw Error('Invalid audit key configuration'); }
  if (key.asymmetricKeyType !== 'ed25519') throw Error('Invalid audit key configuration');
  return (body, headers = new Headers(), now = Date.now()) => {
    if (!Number.isSafeInteger(now) || now < 0) throw Error('Invalid audit timestamp');
    const time = String(now);
    return {
      'x-vx4-audit-key-id': id,
      'x-vx4-audit-timestamp': time,
      'x-vx4-audit-signature': sign(null, message(time, id, headers, body), key).toString('base64url'),
    };
  };
}
function createAuditVerifier(configuration) {
  let values, keys;
  try {
    values = JSON.parse(configuration);
    if (!values || typeof values !== 'object' || Array.isArray(values) || !Object.keys(values).length || Object.keys(values).length > 8) throw Error();
    keys = new Map(Object.entries(values).map(([id, value]) => {
      if (!keyIdPattern.test(id)) throw Error();
      const key = createPublicKey({ key: der(value), format: 'der', type: 'spki' });
      if (key.asymmetricKeyType !== 'ed25519') throw Error();
      return [id, key];
    }));
  } catch { throw Error('Invalid audit verification configuration'); }
  // Callers must atomically persist request-id/stage to reject in-window replays.
  return (body, headers, now = Date.now()) => {
    try {
      const id = headers.get('x-vx4-audit-key-id'), time = headers.get('x-vx4-audit-timestamp'), signature = headers.get('x-vx4-audit-signature');
      if (!keys.has(id) || !/^[0-9]{1,16}$/.test(time || '') || !/^[A-Za-z0-9_-]{86}$/.test(signature || '')) return null;
      const timestamp = Number(time);
      if (!Number.isSafeInteger(timestamp) || !Number.isSafeInteger(now) || Math.abs(now - timestamp) > 60_000) return null;
      const bytes = Buffer.from(signature, 'base64url');
      if (bytes.toString('base64url') !== signature) return null;
      return verify(null, message(time, id, headers, body), keys.get(id), bytes) ? id : null;
    } catch { return null; }
  };
}
module.exports = { createAuditSigner, createAuditVerifier, credentialFingerprint };
