/**
 * File Upload & Image Optimization Middleware
 */

import fs from 'fs';
import path from 'path';
import { Request, Response, NextFunction } from 'express';
import multer, { FileFilterCallback } from 'multer';
import sharp from 'sharp';
import logger from '../utils/logger';

export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/jpg',
];
export const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB

const memoryStorage = multer.memoryStorage();

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype.toLowerCase())) {
    cb(null, true);
  } else {
    const error = new Error(
      'শুধুমাত্র JPG, PNG অথবা WebP ফরম্যাটের ছবি আপলোড করা যাবে। (Only JPG, PNG, or WebP files are allowed)'
    ) as Error & { code?: string; status?: number };
    error.code = 'INVALID_FILE_TYPE';
    error.status = 400;
    cb(error);
  }
};

export const upload = multer({
  storage: memoryStorage,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter,
});

interface SaveMetadata {
  tenantCode?: string;
  category?: string;
  filename: string;
}

class StorageService {
  driver: string;

  constructor() {
    this.driver = process.env.STORAGE_DRIVER || 'local';
  }

  async save(buffer: Buffer, { tenantCode, category, filename }: SaveMetadata): Promise<string> {
    if (this.driver === 'cloudinary' && process.env.CLOUDINARY_URL) {
      return this.saveToCloudinary(buffer, { tenantCode, category, filename });
    } else if (this.driver === 's3' && process.env.AWS_S3_BUCKET) {
      return this.saveToS3(buffer, { tenantCode, category, filename });
    }
    return this.saveToLocal(buffer, { tenantCode, category, filename });
  }

  async saveToLocal(
    buffer: Buffer,
    { tenantCode, category, filename }: SaveMetadata
  ): Promise<string> {
    const safeTenant = (tenantCode || 'global')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '');
    const safeCategory = (category || 'general')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '');

    const uploadDir = path.join(
      __dirname,
      '../../public/uploads',
      safeTenant,
      safeCategory
    );

    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const filePath = path.join(uploadDir, filename);
    await fs.promises.writeFile(filePath, buffer);

    const publicUrl = `/uploads/${safeTenant}/${safeCategory}/${filename}`;
    logger.info(
      `[UploadService] Saved optimized file locally: ${publicUrl} (${buffer.length} bytes)`
    );
    return publicUrl;
  }

  async saveToCloudinary(
    _buffer: Buffer,
    { tenantCode, category, filename }: SaveMetadata
  ): Promise<string> {
    logger.info(`[UploadService] Cloudinary adapter stub invoked for ${filename}`);
    return `https://res.cloudinary.com/rizex/image/upload/${tenantCode}/${category}/${filename}`;
  }

  async saveToS3(
    _buffer: Buffer,
    { tenantCode, category, filename }: SaveMetadata
  ): Promise<string> {
    logger.info(`[UploadService] S3 adapter stub invoked for ${filename}`);
    return `https://${process.env.AWS_S3_BUCKET}.s3.amazonaws.com/${tenantCode}/${category}/${filename}`;
  }
}

export const storageService = new StorageService();

export function createUploadMiddleware(
  fieldName = 'photo',
  category = 'students'
) {
  const multerSingle = upload.single(fieldName);

  return (req: Request, res: Response, next: NextFunction) => {
    multerSingle(req, res, async (err: any) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          const msg =
            'ছবির সাইজ সর্বোচ্চ ২ মেগাবাইট (2MB) হতে পারবে। (File size must not exceed 2MB)';
          if (req.xhr || req.headers.accept?.includes('application/json')) {
            return res.status(400).json({ success: false, message: msg });
          }
          if (req.session) {
            req.session.flash = { type: 'error', message: msg };
          }
          return res.redirect('back');
        }

        if (err.code === 'INVALID_FILE_TYPE') {
          if (req.xhr || req.headers.accept?.includes('application/json')) {
            return res.status(400).json({ success: false, message: err.message });
          }
          if (req.session) {
            req.session.flash = { type: 'error', message: err.message };
          }
          return res.redirect('back');
        }

        logger.error(`Multer upload error: ${err.message}`);
        return next(err);
      }

      if (!req.file) {
        return next();
      }

      try {
        const tenantCode =
          req.tenant?.code ||
          req.tenant?.subdomain ||
          req.session?.tenantSubdomain ||
          'school';
        const timestamp = Date.now();
        const randomSalt = Math.random().toString(36).substring(2, 8);
        const filename = `${category.replace(/s$/, '')}-${timestamp}-${randomSalt}.webp`;

        let optimizedBuffer: Buffer;
        try {
          optimizedBuffer = await sharp(req.file.buffer)
            .resize({
              width: 450,
              height: 450,
              fit: 'cover',
              position: 'center',
            })
            .webp({ quality: 80, effort: 4 })
            .toBuffer();
        } catch (sharpError) {
          const msg =
            sharpError instanceof Error ? sharpError.message : String(sharpError);
          logger.warn(
            `Sharp processing failed, falling back to raw buffer: ${msg}`
          );
          optimizedBuffer = req.file.buffer;
        }

        const publicUrl = await storageService.save(optimizedBuffer, {
          tenantCode,
          category,
          filename,
        });

        const fileWithMeta = req.file as Express.Multer.File & {
          url?: string;
          optimizedSize?: number;
          isOptimized?: boolean;
        };
        fileWithMeta.url = publicUrl;
        fileWithMeta.filename = filename;
        fileWithMeta.optimizedSize = optimizedBuffer.length;
        fileWithMeta.isOptimized = true;

        return next();
      } catch (processError) {
        const msg =
          processError instanceof Error
            ? processError.message
            : String(processError);
        logger.error(`Error optimizing uploaded image: ${msg}`);
        return next(processError);
      }
    });
  };
}

export const uploadExcelFile = multer({
  storage: memoryStorage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const name = String(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    if (
      name.endsWith('.xlsx') ||
      name.endsWith('.csv') ||
      mime.includes('spreadsheetml') ||
      mime.includes('excel') ||
      mime.includes('csv') ||
      mime === 'application/octet-stream'
    ) {
      cb(null, true);
    } else {
      const err = new Error(
        'শুধুমাত্র .xlsx বা .csv ফরম্যাটের এক্সেল ফাইল আপলোড করা যাবে।'
      ) as Error & { status?: number };
      err.status = 400;
      cb(err);
    }
  },
}).single('excelFile');

const uploadVoucher = multer({
  storage: memoryStorage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const mime = String(file.mimetype || '').toLowerCase();
    const name = String(file.originalname || '').toLowerCase();
    if (
      mime.startsWith('image/') ||
      mime === 'application/pdf' ||
      name.endsWith('.pdf') ||
      name.endsWith('.png') ||
      name.endsWith('.jpg') ||
      name.endsWith('.jpeg') ||
      name.endsWith('.webp')
    ) {
      cb(null, true);
    } else {
      const err = new Error(
        'শুধুমাত্র ছবি (JPG/PNG/WebP) বা PDF ভাউচার ফাইল আপলোড করা যাবে।'
      ) as Error & { status?: number };
      err.status = 400;
      cb(err);
    }
  },
}).single('attachment');

export function uploadVoucherAttachment(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  uploadVoucher(req, res, async (err: any) => {
    if (err) {
      return next(err);
    }
    if (req.file && req.file.buffer) {
      try {
        const tenantSub = req.tenant?.subdomain || 'default';
        const uploadDir = path.join(
          __dirname,
          '..',
          '..',
          'public',
          'uploads',
          tenantSub,
          'vouchers'
        );
        fs.mkdirSync(uploadDir, { recursive: true });
        const ext =
          path.extname(req.file.originalname || '.bin').toLowerCase() || '.bin';
        const filename = `vch-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
        await fs.promises.writeFile(
          path.join(uploadDir, filename),
          req.file.buffer
        );
        req.uploadedVoucherUrl = `/uploads/${tenantSub}/vouchers/${filename}`;
      } catch (writeErr) {
        const msg =
          writeErr instanceof Error ? writeErr.message : String(writeErr);
        logger.warn(`Voucher file write warning: ${msg}`);
      }
    }
    next();
  });
}

export const uploadStudentPhoto = createUploadMiddleware('photo', 'students');
export const uploadTeacherPhoto = createUploadMiddleware('photo', 'teachers');
export const uploadInstituteLogo = createUploadMiddleware('logo', 'logos');
