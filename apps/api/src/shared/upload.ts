import { randomUUID } from 'node:crypto';
import { maxUploadMegabytes } from '@portfolio/contracts';
import type { RequestHandler } from 'express';
import { fileTypeFromBuffer } from 'file-type';
import multer, { MulterError } from 'multer';
import type { FileStorage } from './storage';

const multipart = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxUploadMegabytes * 1024 * 1024, files: 1 },
}).single('file');

export const receiveFile: RequestHandler = (request, response, next) => {
  multipart(request, response, error => {
    if (!error) {
      next();
      return;
    }
    // * Anything else that stops the parse is a form that was sent broken.
    const tooLarge =
      error instanceof MulterError && error.code === 'LIMIT_FILE_SIZE';
    response.status(tooLarge ? 413 : 400).json({
      error: 'The file was not uploaded',
      fields: {
        file: tooLarge
          ? `The file is over ${maxUploadMegabytes} MB`
          : 'Send one file',
      },
    });
  });
};

export type FileKind = {
  // * Keyed by the type read from the content. SVG is left out because it can carry scripts.
  types: Record<string, string>;
  refusal: string;
};

export const images: FileKind = {
  types: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' },
  refusal: 'Choose a JPEG, PNG or WebP image',
};

// * Without JPEG: an icon is shown as a silhouette, so it needs a transparent background.
export const icons: FileKind = {
  types: { 'image/png': 'png', 'image/webp': 'webp' },
  refusal: 'Choose a PNG or WebP image',
};

export const pdfs: FileKind = {
  types: { 'application/pdf': 'pdf' },
  refusal: 'Choose a PDF file',
};

// * Answers the file's new address, or nothing when its content is not of this kind.
export async function storeFile(
  storage: FileStorage,
  folder: string,
  kind: FileKind,
  content: Buffer
) {
  const type = (await fileTypeFromBuffer(content))?.mime;
  const extension = type && kind.types[type];
  if (!extension) return undefined;
  // * A new address each time, so no cache can serve the file that was replaced.
  return storage.put(`${folder}/${randomUUID()}.${extension}`, content, type);
}
