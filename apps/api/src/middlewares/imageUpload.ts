import type { RequestHandler } from 'express';
import multer from 'multer';
import { IMAGE_MAX_BYTES, MIME_BY_TYPE, UPLOAD_HARD_LIMIT_BYTES } from '../config/library';
import type { ImageType } from '../config/library';
import { AppError } from '../utils/AppError';
import { detectImageType } from '../utils/detectImageType';

type ImageUploadOptions = { field: string; types: readonly ImageType[] };

const MB = 1024 * 1024;
const NO_FILE_MESSAGE = 'Elige una imagen para subir.';
const INVALID_TYPE_MESSAGE = 'Ese archivo no es una imagen JPG, PNG, WebP o GIF.';

// Upload routes take exactly one file and no text fields, so the global text sanitizer has nothing to miss.
// Multer only rejects early on the declared MIME type and a hard size ceiling; the real checks run on the bytes.
const createImageUpload = ({ field, types }: ImageUploadOptions): RequestHandler[] => {
  const allowedMimes = new Set(types.map((type) => MIME_BY_TYPE[type]));

  const parse = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: UPLOAD_HARD_LIMIT_BYTES, files: 1, fields: 0, parts: 1 },
    fileFilter: (_req, file, callback) => {
      if (allowedMimes.has(file.mimetype)) callback(null, true);
      else callback(new AppError(INVALID_TYPE_MESSAGE, 400));
    },
  }).single(field);

  const verify: RequestHandler = (req, _res, next) => {
    if (!req.file) return next(new AppError(NO_FILE_MESSAGE, 400));
    const type = detectImageType(req.file.buffer);
    if (!type || !types.includes(type)) return next(new AppError(INVALID_TYPE_MESSAGE, 400));
    const limit = IMAGE_MAX_BYTES[type];
    if (req.file.size > limit) return next(new AppError(`La imagen pesa más de ${limit / MB} MB.`, 413));
    return next();
  };

  return [parse, verify];
};

export { createImageUpload };
