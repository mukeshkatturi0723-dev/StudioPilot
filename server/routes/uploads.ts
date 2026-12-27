import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.ts';
import { formatApiError } from '../services/errorUtils.ts';
import { storageService } from '../services/storageService.ts';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB per image
const MAX_FILES_PER_REQUEST = 5;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_REQUEST,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(
        new Error(
          `Unsupported file type: ${file.mimetype}. Supported image formats: JPEG, PNG, WEBP, GIF.`
        )
      );
      return;
    }
    cb(null, true);
  },
});

export const uploadsRouter = Router();

uploadsRouter.post(
  '/',
  requireFirebaseAuth,
  (req: Request, res: Response, next: NextFunction) => {
    upload.array('files', MAX_FILES_PER_REQUEST)(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
          res.status(status).json({
            error: err.code,
            message:
              err.code === 'LIMIT_FILE_SIZE'
                ? 'Image exceeds the 15 MB upload limit.'
                : err.message,
          });
          return;
        }

        res.status(400).json({
          error: 'INVALID_FILE',
          message: err instanceof Error ? err.message : 'Invalid image upload.',
        });
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) {
      res.status(400).json({
        error: 'NO_FILES',
        message: 'At least one supported image file (JPEG, PNG, WEBP, GIF) is required.',
      });
      return;
    }

    try {
      const uploaded = await Promise.all(
        files.map((file) =>
          storageService.uploadImage({
            buffer: file.buffer,
            originalname: file.originalname,
            mimetype: file.mimetype,
            size: file.size,
          })
        )
      );
      res.status(201).json({ attachments: uploaded });
    } catch (error) {
      const formatted = formatApiError(
        error,
        'Failed to upload reference image to fal storage.'
      );
      console.error('[Uploads] Failed to upload reference:', formatted.message);
      res.status(formatted.statusCode === 500 ? 502 : formatted.statusCode).json({
        error: formatted.code,
        message: formatted.message,
      });
    }
  }
);
