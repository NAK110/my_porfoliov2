import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

export type FileStorage = {
  // * Answers the public address of the stored file.
  put(key: string, body: Buffer, contentType: string): Promise<string>;
};

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  filesUrl: string;
};

export function createR2Storage(config: R2Config): FileStorage {
  // * https://developers.cloudflare.com/r2/examples/aws/aws-sdk-js-v3/
  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  const base = config.filesUrl.replace(/\/$/, '');

  return {
    async put(key, body, contentType) {
      await client.send(
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        })
      );
      return `${base}/${key}`;
    },
  };
}
