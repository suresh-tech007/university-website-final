import Notice from '../models/Notice.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { parsePagination, buildMeta, escapeRegex, buildSort } from '../utils/pagination.js';
import { logActivity } from '../services/auditService.js';
import { uploadBuffer, deleteStoredFile } from '../services/storageService.js';

const slugify = (text) =>
  String(text).toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/[\s-]+/g, '-').replace(/^-|-$/g, '').slice(0, 90);

async function uniqueSlug(title, excludeId = null) {
  const base = slugify(title) || 'notice';
  let slug = base;
  let i = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await Notice.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    i += 1;
    slug = `${base}-${i}`;
  }
  return slug;
}

const parseBool = (v) => v === true || v === 'true' || v === '1';

/* --------------------------------- Admin ---------------------------------- */

export const listNotices = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 15 });
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ title: rx }, { summary: rx }, { content: rx }];
  }
  if (req.query.category) filter.category = req.query.category;
  if (req.query.status === 'published') filter.isPublished = true;
  if (req.query.status === 'draft') filter.isPublished = false;
  const [notices, total] = await Promise.all([
    Notice.find(filter).sort(buildSort(req.query, ['publishDate', 'createdAt', 'title', 'expiryDate'], 'publishDate')).skip(skip).limit(limit).lean(),
    Notice.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: { notices }, meta: buildMeta({ total, page, limit }) });
});

export const getNotice = asyncHandler(async (req, res) => {
  const notice = await Notice.findById(req.params.id).lean();
  if (!notice) throw ApiError.notFound('Notice not found');
  return sendSuccess(res, { data: { notice } });
});

export const createNotice = asyncHandler(async (req, res) => {
  const body = req.body;
  const notice = new Notice({
    title: body.title, slug: await uniqueSlug(body.title), category: body.category || 'General',
    summary: body.summary || '', content: body.content,
    publishDate: body.publishDate || new Date(), expiryDate: body.expiryDate || null,
    isPublished: body.isPublished === undefined ? true : parseBool(body.isPublished),
    isPinned: parseBool(body.isPinned), createdBy: req.user._id,
  });
  if (req.file) {
    const uploaded = await uploadBuffer(req.file.buffer, { folder: 'notices', filename: req.file.originalname });
    notice.attachment = { url: uploaded.url, publicId: uploaded.publicId, originalName: req.file.originalname, size: req.file.size };
  }
  await notice.save();
  await logActivity(req, { action: 'notice_create', module: 'notices', description: `Created notice "${notice.title}"`, targetId: notice._id });
  return sendCreated(res, { message: 'Notice created successfully', data: { notice } });
});

export const updateNotice = asyncHandler(async (req, res) => {
  const notice = await Notice.findById(req.params.id);
  if (!notice) throw ApiError.notFound('Notice not found');
  const body = req.body;
  if (body.title && body.title !== notice.title) {
    notice.title = body.title;
    notice.slug = await uniqueSlug(body.title, notice._id);
  }
  if (body.category !== undefined) notice.category = body.category;
  if (body.summary !== undefined) notice.summary = body.summary;
  if (body.content !== undefined) notice.content = body.content;
  if (body.publishDate !== undefined) notice.publishDate = body.publishDate || notice.publishDate;
  if (body.expiryDate !== undefined) notice.expiryDate = body.expiryDate || null;
  if (body.isPublished !== undefined) notice.isPublished = parseBool(body.isPublished);
  if (body.isPinned !== undefined) notice.isPinned = parseBool(body.isPinned);
  if (req.file) {
    if (notice.attachment?.publicId) await deleteStoredFile(notice.attachment.publicId);
    const uploaded = await uploadBuffer(req.file.buffer, { folder: 'notices', filename: req.file.originalname });
    notice.attachment = { url: uploaded.url, publicId: uploaded.publicId, originalName: req.file.originalname, size: req.file.size };
  }
  if (parseBool(body.removeAttachment) && notice.attachment?.publicId) {
    await deleteStoredFile(notice.attachment.publicId);
    notice.attachment = { url: '', publicId: '', originalName: '', size: 0 };
  }
  await notice.save();
  await logActivity(req, { action: 'notice_update', module: 'notices', description: `Updated notice "${notice.title}"`, targetId: notice._id });
  return sendSuccess(res, { message: 'Notice updated successfully', data: { notice } });
});

export const deleteNotice = asyncHandler(async (req, res) => {
  const notice = await Notice.findById(req.params.id);
  if (!notice) throw ApiError.notFound('Notice not found');
  if (notice.attachment?.publicId) await deleteStoredFile(notice.attachment.publicId);
  await notice.deleteOne();
  await logActivity(req, { action: 'notice_delete', module: 'notices', description: `Deleted notice "${notice.title}"`, targetId: notice._id });
  return sendSuccess(res, { message: 'Notice deleted', data: { deleted: true } });
});

/* --------------------------------- Public --------------------------------- */

const publicFilter = () => {
  const now = new Date();
  return {
    isPublished: true,
    publishDate: { $lte: now },
    $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
  };
};

export const publicNotices = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10 });
  const filter = publicFilter();
  if (req.query.category) filter.category = req.query.category;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$and = [{ $or: [{ title: rx }, { summary: rx }, { content: rx }] }];
  }
  const [notices, total] = await Promise.all([
    Notice.find(filter).select('-content').sort({ isPinned: -1, publishDate: -1 }).skip(skip).limit(limit).lean(),
    Notice.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: { notices }, meta: buildMeta({ total, page, limit }) });
});

export const publicNoticeDetail = asyncHandler(async (req, res) => {
  const byId = /^[a-f\d]{24}$/i.test(req.params.idOrSlug);
  const filter = { ...publicFilter(), ...(byId ? { _id: req.params.idOrSlug } : { slug: req.params.idOrSlug }) };
  const notice = await Notice.findOneAndUpdate(filter, { $inc: { views: 1 } }, { new: true }).lean();
  if (!notice) throw ApiError.notFound('Notice not found or has expired');
  return sendSuccess(res, { data: { notice } });
});
