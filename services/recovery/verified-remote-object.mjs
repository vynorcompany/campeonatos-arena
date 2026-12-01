import { randomUUID } from 'node:crypto';
import { encryptToWritable } from './remote-envelope.mjs';
import { multipartSink } from './multipart-sink.mjs';
import { s3MultipartAdapter } from './s3-multipart-adapter.mjs';
import { verifyRemoteEnvelope } from './verify-remote-envelope.mjs';

// A new random name avoids replacing an existing recovery point. The caller may
// publish a manifest only after this function returns. Failures never delete a
// completed object: its state can be audited separately, even after a timeout.
export async function uploadVerifiedObject(input, { client, commands, bucket, prefix, key, partSize }) {
  if (!bucket || typeof prefix !== 'string' || !prefix || prefix.startsWith('/') || prefix.split('/').some((part) => part === '..')) throw new Error('Invalid recovery destination.');
  if (typeof commands?.GetObjectCommand !== 'function') throw new Error('S3 read command is required.');
  const objectKey = `${prefix.replace(/\/+$/, '')}/${randomUUID()}.enc`;
  const adapter = s3MultipartAdapter(client, commands, { bucket, key: objectKey });
  const digest = await encryptToWritable(input, multipartSink(adapter, partSize === undefined ? {} : { partSize }), key);
  const response = await client.send(new commands.GetObjectCommand({ Bucket: bucket, Key: objectKey }));
  if (!response.Body || typeof response.Body[Symbol.asyncIterator] !== 'function') throw new Error('Remote object has no readable body.');
  await verifyRemoteEnvelope(response.Body, key, digest);
  return { file: objectKey, ...digest };
}
