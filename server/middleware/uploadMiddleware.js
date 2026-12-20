const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const DONATION_UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'donations');
const DELIVERY_UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'deliveries');
const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PHOTO_COUNT = 5;

const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function createDiskStorage(targetDir, prefix) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureDir(targetDir);
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const rawExt = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ALLOWED_EXTENSIONS.has(rawExt)
        ? rawExt
        : ALLOWED_MIME_TO_EXT[file.mimetype] || '.jpg';
      const uniqueName = `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
      cb(null, uniqueName);
    },
  });
}

function fileFilter(_req, file, cb) {
  const mime = String(file.mimetype || '').toLowerCase();
  const ext = path.extname(file.originalname || '').toLowerCase();

  if (!ALLOWED_MIME_TO_EXT[mime] || (ext && !ALLOWED_EXTENSIONS.has(ext))) {
    const err = new Error('Only JPG, JPEG, PNG, and WEBP photos are allowed.');
    err.statusCode = 400;
    return cb(err);
  }

  return cb(null, true);
}

function removeLocalFile(fileUrl, urlPrefix, baseDir) {
  if (!fileUrl || typeof fileUrl !== 'string') return;
  if (!fileUrl.startsWith(urlPrefix)) return;

  const filename = path.basename(fileUrl);
  if (!filename || filename === '.' || filename === '..') return;

  const fullPath = path.join(baseDir, filename);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

function createMultiPhotoUploadMiddleware({
  targetDir,
  urlPrefix,
  filenamePrefix,
  fieldNames,
  reqFilesKey,
  label,
}) {
  const upload = multer({
    storage: createDiskStorage(targetDir, filenamePrefix),
    fileFilter,
    limits: {
      fileSize: MAX_PHOTO_SIZE_BYTES,
      files: MAX_PHOTO_COUNT,
    },
  });

  return (req, res, next) => {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.includes('multipart/form-data')) {
      return next();
    }

    return upload.fields(
      fieldNames.map((name) => ({ name, maxCount: MAX_PHOTO_COUNT }))
    )(req, res, (err) => {
      const collected = fieldNames.flatMap((name) => req.files?.[name] || []);

      const cleanupPartial = () => {
        collected.forEach((file) => {
          removeLocalFile(`${urlPrefix}${file.filename}`, urlPrefix, targetDir);
        });
      };

      if (err) {
        cleanupPartial();
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
              status: 'error',
              message: `Each ${label} must be 5 MB or smaller.`,
            });
          }
          if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
            return res.status(400).json({
              status: 'error',
              message: `You can upload a maximum of ${MAX_PHOTO_COUNT} ${label}s.`,
            });
          }
          return res.status(400).json({
            status: 'error',
            message: err.message || `Invalid ${label} upload.`,
          });
        }

        return res.status(err.statusCode || 400).json({
          status: 'error',
          message: err.message || `Invalid ${label} upload.`,
        });
      }

      if (collected.length > MAX_PHOTO_COUNT) {
        cleanupPartial();
        return res.status(400).json({
          status: 'error',
          message: `You can upload a maximum of ${MAX_PHOTO_COUNT} ${label}s.`,
        });
      }

      req[reqFilesKey] = collected;
      return next();
    });
  };
}

const handleDonationPhotoUpload = createMultiPhotoUploadMiddleware({
  targetDir: DONATION_UPLOAD_DIR,
  urlPrefix: '/uploads/donations/',
  filenamePrefix: 'donation',
  fieldNames: ['foodPhotos', 'foodPhoto'],
  reqFilesKey: 'uploadedFoodFiles',
  label: 'food photo',
});

const handleDeliveryProofUpload = createMultiPhotoUploadMiddleware({
  targetDir: DELIVERY_UPLOAD_DIR,
  urlPrefix: '/uploads/deliveries/',
  filenamePrefix: 'proof',
  fieldNames: ['deliveryProofs', 'deliveryProof'],
  reqFilesKey: 'uploadedProofFiles',
  label: 'delivery proof photo',
});

function removeLocalDonationPhoto(imageUrl) {
  removeLocalFile(imageUrl, '/uploads/donations/', DONATION_UPLOAD_DIR);
}

function removeLocalDonationPhotos(urls = []) {
  if (!Array.isArray(urls)) return;
  urls.forEach((url) => removeLocalDonationPhoto(url));
}

function removeLocalDeliveryPhoto(imageUrl) {
  removeLocalFile(imageUrl, '/uploads/deliveries/', DELIVERY_UPLOAD_DIR);
}

function removeLocalDeliveryPhotos(urls = []) {
  if (!Array.isArray(urls)) return;
  urls.forEach((url) => removeLocalDeliveryPhoto(url));
}

module.exports = {
  DONATION_UPLOAD_DIR,
  DELIVERY_UPLOAD_DIR,
  MAX_PHOTO_SIZE_BYTES,
  MAX_PHOTO_COUNT,
  handleDonationPhotoUpload,
  handleDeliveryProofUpload,
  removeLocalDonationPhoto,
  removeLocalDonationPhotos,
  removeLocalDeliveryPhoto,
  removeLocalDeliveryPhotos,
};
