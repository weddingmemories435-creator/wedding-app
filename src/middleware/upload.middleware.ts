import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';

const tempDirectory = path.resolve('temp');

fs.mkdirSync(tempDirectory, { recursive: true });

const formatosPermitidos = [
  'image/jpeg',
  'image/png',
  'image/webp'
];

const maxSize =
  Number(process.env.MAX_FILE_SIZE_MB || 100) * 1024 * 1024;

export const upload = multer({
  storage: multer.diskStorage({
    destination: tempDirectory,

    filename: (_req, file, callback) => {
      callback(
        null,
        `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`
      );
    }
  }),

  limits: {
    fileSize: maxSize,
    files: 1
  },

  fileFilter: (_req, file, callback) => {

    if (!formatosPermitidos.includes(file.mimetype)) {
      return callback(
        new Error('Formato de imagen no permitido.')
      );
    }

    callback(null, true);
  }
});
