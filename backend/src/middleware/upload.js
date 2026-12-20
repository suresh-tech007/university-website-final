import multer from 'multer';
import path from 'node:path';
import config from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const DOCUMENT_MIMES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'text/plain',
  ...IMAGE_MIMES,
];
const IMPORT_MIMES = [
  'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
];

const storage = multer.memoryStorage();
const limits = { fileSize: config.maxUploadMb * 1024 * 1024, files: 10 };

const allowedExtensions = {
  image: ['.jpg', '.jpeg', '.png', '.webp'],
  document: ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.txt', '.jpg', '.jpeg', '.png', '.webp'],
  import: ['.csv', '.xlsx', '.xls'],
};

const makeFilter = (kind, mimes) => (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (allowedExtensions[kind].includes(ext) && mimes.includes(file.mimetype)) return cb(null, true);
  return cb(new ApiError(400, `Unsupported file type: ${file.originalname}. Allowed: ${allowedExtensions[kind].join(', ')}`));
};

const imageMulter = multer({ storage, limits, fileFilter: makeFilter('image', IMAGE_MIMES) });
const documentMulter = multer({ storage, limits, fileFilter: makeFilter('document', DOCUMENT_MIMES) });
const importMulter = multer({ storage, limits, fileFilter: makeFilter('import', IMPORT_MIMES) });

export const uploadImage = imageMulter.single('image');
export const uploadImages = imageMulter.array('images', 10);
export const uploadDocument = documentMulter.single('file');
export const uploadImport = importMulter.single('file');
export const uploadStudentFiles = documentMulter.fields([
  { name: 'photo', maxCount: 1 },
  { name: 'documents', maxCount: 10 },
]);
export const uploadContentFiles = documentMulter.fields([
  { name: 'file', maxCount: 1 },
  { name: 'image', maxCount: 1 },
  { name: 'photo', maxCount: 1 },
]);

export default { uploadImage, uploadImages, uploadDocument, uploadImport, uploadStudentFiles, uploadContentFiles };
