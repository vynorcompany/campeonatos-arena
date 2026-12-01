import { Writable } from 'node:stream';

// adapter: begin() -> upload ID; put(id, number, bytes) -> ETag;
// finish(id, [{PartNumber, ETag}]); abort(id). No local staging files.
export function multipartSink(adapter, { partSize = 8 * 1024 * 1024, maxParts = 10000 } = {}) {
  if (!Number.isSafeInteger(partSize) || partSize < 5 * 1024 * 1024) throw new Error('Part size is below the S3 minimum.');
  if (!Number.isSafeInteger(maxParts) || maxParts < 1 || maxParts > 10000) throw new Error('Invalid multipart limit.');
  let uploadId, completed = false, buffered = [], bufferedBytes = 0;
  const parts = [];
  async function start() {
    if (!uploadId) {
      uploadId = await adapter.begin();
      if (!uploadId) throw new Error('Multipart upload has no identifier.');
    }
  }
  async function upload(chunk) {
    if (parts.length >= maxParts) throw new Error('Multipart upload exceeds part limit.');
    const number = parts.length + 1;
    const etag = await adapter.put(uploadId, number, chunk);
    if (!etag) throw new Error('Multipart part has no ETag.');
    parts.push({ PartNumber: number, ETag: etag });
  }
  return new Writable({
    write(chunk, _encoding, callback) {
      (async () => {
        await start();
        let remaining = Buffer.from(chunk);
        while (remaining.length) {
          const take = Math.min(partSize - bufferedBytes, remaining.length);
          buffered.push(remaining.subarray(0, take)); bufferedBytes += take;
          remaining = remaining.subarray(take);
          if (bufferedBytes === partSize) { const part = Buffer.concat(buffered, bufferedBytes); buffered = []; bufferedBytes = 0; await upload(part); }
        }
      })().then(() => callback(), callback);
    },
    final(callback) {
      (async () => {
        await start();
        if (bufferedBytes) { const part = Buffer.concat(buffered, bufferedBytes); buffered = []; bufferedBytes = 0; await upload(part); }
        if (!parts.length) throw new Error('Cannot commit an empty multipart upload.');
        await adapter.finish(uploadId, parts);
        completed = true;
      })().then(() => callback(), callback);
    },
    destroy(error, callback) {
      buffered = []; bufferedBytes = 0;
      if (!uploadId || completed) { callback(error); return; }
      Promise.resolve().then(() => adapter.abort(uploadId)).then(() => callback(error), () => callback(error || new Error('Multipart abort failed.')));
    },
  });
}
