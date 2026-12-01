// Commands come from @aws-sdk/client-s3 so the transport can be tested without credentials.
export function s3MultipartAdapter(client, commands, { bucket, key }) {
  if (!bucket || !key) throw new Error('A destination bucket and object key are required.');
  const { CreateMultipartUploadCommand, UploadPartCommand, CompleteMultipartUploadCommand, AbortMultipartUploadCommand } = commands;
  if ([CreateMultipartUploadCommand, UploadPartCommand, CompleteMultipartUploadCommand, AbortMultipartUploadCommand].some((command) => typeof command !== 'function')) throw new Error('S3 multipart commands are required.');
  return {
    async begin() {
      const result = await client.send(new CreateMultipartUploadCommand({ Bucket: bucket, Key: key, ContentType: 'application/octet-stream' }));
      return result.UploadId;
    },
    async put(uploadId, number, body) {
      const result = await client.send(new UploadPartCommand({ Bucket: bucket, Key: key, UploadId: uploadId, PartNumber: number, Body: body, ContentLength: body.length }));
      return result.ETag;
    },
    async finish(uploadId, parts) {
      await client.send(new CompleteMultipartUploadCommand({ Bucket: bucket, Key: key, UploadId: uploadId, MultipartUpload: { Parts: parts } }));
    },
    async abort(uploadId) {
      await client.send(new AbortMultipartUploadCommand({ Bucket: bucket, Key: key, UploadId: uploadId }));
    },
  };
}
