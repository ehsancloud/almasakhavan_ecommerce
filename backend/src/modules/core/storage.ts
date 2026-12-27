import { Injectable, Logger } from '@nestjs/common';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { loadEnv } from '../../config/env';
import { err } from '../../common/errors';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

/** Sniff magic bytes — never trust the client-provided mimetype alone. */
export function sniffImageType(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

/**
 * Reverse of the URL uploadImage returns: the storage key for a URL this
 * service produced, or null for anything else (external/bundled asset), so
 * callers only ever delete objects we own. Local: `/uploads/<key>`.
 * S3: `<S3_PUBLIC_URL>/<key>` or the endpoint/bucket base uploadImage builds.
 */
export function storageKeyFromUrl(
  url: string | null | undefined,
  env: { STORAGE_DRIVER: string; S3_PUBLIC_URL?: string; S3_ENDPOINT?: string; S3_BUCKET: string; S3_REGION: string },
): string | null {
  if (!url) return null;
  const clean = (key: string): string | null => {
    const decoded = (() => { try { return decodeURIComponent(key); } catch { return key; } })();
    if (!decoded || decoded.startsWith('/') || decoded.split('/').includes('..')) return null;
    return decoded;
  };
  if (env.STORAGE_DRIVER !== 's3') {
    return url.startsWith('/uploads/') ? clean(url.slice('/uploads/'.length).split(/[?#]/)[0] ?? '') : null;
  }
  const bases = [
    env.S3_PUBLIC_URL,
    env.S3_ENDPOINT ? `${env.S3_ENDPOINT.replace(/\/$/, '')}/${env.S3_BUCKET}` : undefined,
    `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com`,
  ].filter((b): b is string => Boolean(b)).map((b) => b.replace(/\/$/, ''));
  for (const base of bases) {
    if (url.startsWith(`${base}/`)) return clean(url.slice(base.length + 1).split(/[?#]/)[0] ?? '');
  }
  return null;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private s3?: S3Client;
  private client(): S3Client {
    if (!this.s3) {
      const env = loadEnv();
      this.s3 = new S3Client({
        region: env.S3_REGION,
        endpoint: env.S3_ENDPOINT,
        forcePathStyle: Boolean(env.S3_ENDPOINT),
        credentials: env.S3_ACCESS_KEY && env.S3_SECRET_KEY
          ? { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY }
          : undefined,
      });
    }
    return this.s3;
  }

  async uploadImage(input: { buffer: Buffer; folder: string }): Promise<{ url: string; thumbUrl: string; key: string }> {
    if (input.buffer.length > MAX_BYTES) throw err.validation('حجم تصویر نباید بیشتر از ۵ مگابایت باشد');
    const type = sniffImageType(input.buffer);
    if (!type || !ALLOWED[type]) throw err.validation('فقط تصویر JPG، PNG یا WebP مجاز است');
    const ext = ALLOWED[type] ?? extname('x.jpg');
    const key = `${input.folder}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}${ext}`;
    const thumbKey = key.replace(/(\.[^.]+)$/, '-thumb$1');
    let thumb: Buffer = input.buffer;
    try {
      const sharp = (await import('sharp')).default;
      thumb = await sharp(input.buffer).resize({ width: 400, withoutEnlargement: true }).toBuffer();
    } catch (e) {
      this.logger.warn(`sharp thumbnail failed, using original: ${(e as Error).message}`);
    }
    const env = loadEnv();
    if (env.STORAGE_DRIVER === 's3') {
      await this.client().send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: input.buffer, ContentType: type }));
      await this.client().send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: thumbKey, Body: thumb, ContentType: type }));
      const base = env.S3_PUBLIC_URL ?? `${env.S3_ENDPOINT ?? `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com`}/${env.S3_BUCKET}`;
      return { url: `${base}/${key}`, thumbUrl: `${base}/${thumbKey}`, key };
    }
    const dir = join(process.cwd(), env.LOCAL_UPLOAD_DIR, input.folder);
    await mkdir(join(dir, new Date().toISOString().slice(0, 10)), { recursive: true });
    await writeFile(join(process.cwd(), env.LOCAL_UPLOAD_DIR, key), input.buffer);
    await writeFile(join(process.cwd(), env.LOCAL_UPLOAD_DIR, thumbKey), thumb);
    return { url: `/uploads/${key}`, thumbUrl: `/uploads/${thumbKey}`, key };
  }

  /** Storage key for a URL uploadImage produced, else null (not ours). */
  keyFromUrl(url: string | null | undefined): string | null {
    return storageKeyFromUrl(url, loadEnv());
  }

  async delete(key: string): Promise<void> {
    const env = loadEnv();
    try {
      if (env.STORAGE_DRIVER === 's3') {
        await this.client().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
      } else {
        await unlink(join(process.cwd(), env.LOCAL_UPLOAD_DIR, key));
      }
    } catch { /* already gone */ }
  }
}
