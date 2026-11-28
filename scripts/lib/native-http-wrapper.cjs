const http = require('node:http');

/** Install before loading Next's native standalone entry; preserve its startup lifecycle. */
function installNativeHttpWrapper(wrap) {
  if (typeof wrap !== 'function') throw Error('Invalid native HTTP wrapper');
  const original = http.createServer;
  let installed = true;
  function createServer(...args) {
    const index = typeof args[0] === 'function' ? 0 : typeof args[1] === 'function' ? 1 : -1;
    if (index >= 0) {
      const listener = args[index];
      const wrapped = wrap(listener);
      if (typeof wrapped !== 'function') throw Error('Invalid wrapped HTTP listener');
      args[index] = wrapped;
    }
    return Reflect.apply(original, this, args);
  }
  http.createServer = createServer;
  return () => {
    if (!installed) return;
    installed = false;
    if (http.createServer !== createServer) throw Error('Native HTTP wrapper was replaced');
    http.createServer = original;
  };
}
module.exports = { installNativeHttpWrapper };
