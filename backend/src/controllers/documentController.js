import Document from '../models/Document.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { parsePagination, buildMeta, escapeRegex, buildSort } from '../utils/pagination.js';
import { logActivity } from '../services/auditService.js';
import { uploadBuffer, deleteStoredFile } from '../services/storageService.js';

const parseBool = (v) => v === true || v === 'true' || v === '1';

export const listDocuments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 15 });
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ title: rx }, { description: rx }];
  }
  if (req.query.category) filter.category = req.query.category;
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  const [documents, total] = await Promise.all([
    Document.find(filter).sort(buildSort(req.query, ['createdAt', 'title', 'downloads'], 'createdAt')).skip(skip).limit(limit).lean(),
    Document.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: { documents }, meta: buildMeta({ total, page, limit }) });
});

export const createDocument = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('Please attach a file to upload');
  const uploaded = await uploadBuffer(req.file.buffer, { folder: 'documents', filename: req.file.originalname });
  const doc = await Document.create({
    title: req.body.title, category: req.body.category || 'Other Documents', description: req.body.description || '',
    file: { url: uploaded.url, publicId: uploaded.publicId, originalName: req.file.originalname, mimeType: req.file.mimetype, size: req.file.size },
    isActive: req.body.isActive === undefined ? true : parseBool(req.body.isActive), uploadedBy: req.user._id,
  });
  await logActivity(req, { action: 'document_upload', module: 'documents', description: `Uploaded document "${doc.title}"`, targetId: doc._id });
  return sendCreated(res, { message: 'Document uploaded successfully', data: { document: doc } });
});

export const updateDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) throw ApiError.notFound('Document not found');
  ['title', 'category', 'description'].forEach((f) => { if (req.body[f] !== undefined) doc[f] = req.body[f]; });
  if (req.body.isActive !== undefined) doc.isActive = parseBool(req.body.isActive);
  if (req.file) {
    const uploaded = await uploadBuffer(req.file.buffer, { folder: 'documents', filename: req.file.originalname });
    if (doc.file?.publicId) await deleteStoredFile(doc.file.publicId);
    doc.file = { url: uploaded.url, publicId: uploaded.publicId, originalName: req.file.originalname, mimeType: req.file.mimetype, size: req.file.size };
  }
  await doc.save();
  await logActivity(req, { action: 'document_update', module: 'documents', description: `Updated document "${doc.title}"`, targetId: doc._id });
  return sendSuccess(res, { message: 'Document updated', data: { document: doc } });
});

export const deleteDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findById(req.params.id);
  if (!doc) throw ApiError.notFound('Document not found');
  if (doc.file?.publicId) await deleteStoredFile(doc.file.publicId);
  await doc.deleteOne();
  await logActivity(req, { action: 'document_delete', module: 'documents', description: `Deleted document "${doc.title}"`, targetId: doc._id });
  return sendSuccess(res, { message: 'Document deleted', data: { deleted: true } });
});

export const publicDocuments = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ title: rx }, { description: rx }];
  }
  const documents = await Document.find(filter).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, { data: { documents } });
});

export const downloadDocument = asyncHandler(async (req, res) => {
  const doc = await Document.findOneAndUpdate(
    { _id: req.params.id, isActive: true },
    { $inc: { downloads: 1 } },
    { new: true }
  ).lean();
  if (!doc) throw ApiError.notFound('Document not found');
  return res.redirect(doc.file.url);
});
