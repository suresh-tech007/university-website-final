import Page from '../models/Page.js';
import Person from '../models/Person.js';
import Faq from '../models/Faq.js';
import GalleryItem from '../models/GalleryItem.js';
import CalendarEvent from '../models/CalendarEvent.js';
import ImportantLink from '../models/ImportantLink.js';
import Course from '../models/Course.js';
import Centre from '../models/Centre.js';
import Student from '../models/Student.js';
import Notice from '../models/Notice.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { parsePagination, buildMeta, escapeRegex } from '../utils/pagination.js';
import { logActivity } from '../services/auditService.js';
import { uploadBuffer, deleteStoredFile } from '../services/storageService.js';
import config from '../config/env.js';
import { PAGE_KEYS } from '../config/constants.js';

const parseBool = (v) => v === true || v === 'true' || v === '1';

/* ---------------------------------- Pages --------------------------------- */

export const listPages = asyncHandler(async (_req, res) => {
  const pages = await Page.find().sort({ key: 1 }).lean();
  return sendSuccess(res, { data: { pages } });
});

export const getPage = asyncHandler(async (req, res) => {
  const page = await Page.findOne({ key: req.params.key }).lean();
  if (!page) throw ApiError.notFound('Page content not found');
  return sendSuccess(res, { data: { page } });
});

export const upsertPage = asyncHandler(async (req, res) => {
  const key = String(req.params.key).toLowerCase();
  const page = await Page.findOneAndUpdate(
    { key },
    {
      $set: {
        title: req.body.title,
        subtitle: req.body.subtitle || '',
        body: req.body.body || '',
        sections: Array.isArray(req.body.sections) ? req.body.sections : [],
        heroImage: req.body.heroImage || '',
        updatedBy: req.user._id,
      },
      $setOnInsert: { key },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  await logActivity(req, { action: 'page_update', module: 'content', description: `Updated page content "${key}"`, targetId: page._id });
  return sendSuccess(res, { message: 'Page content saved', data: { page } });
});

export const publicPage = asyncHandler(async (req, res) => {
  const page = await Page.findOne({ key: String(req.params.key).toLowerCase() }).lean();
  if (!page) throw ApiError.notFound('Page not found');
  return sendSuccess(res, { data: { page } });
});

/* --------------------------------- People --------------------------------- */

export const listPeople = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.type) filter.type = req.query.type;
  const people = await Person.find(filter).sort({ order: 1, name: 1 }).lean();
  return sendSuccess(res, { data: { people } });
});

export const createPerson = asyncHandler(async (req, res) => {
  let photo = req.body.photo || '';
  if (req.file) {
    const uploaded = await uploadBuffer(req.file.buffer, { folder: 'people', resourceType: 'image', filename: req.file.originalname });
    photo = uploaded.url;
  }
  const person = await Person.create({
    type: req.body.type, name: req.body.name, designation: req.body.designation,
    qualification: req.body.qualification || '', bio: req.body.bio || '', message: req.body.message || '',
    email: req.body.email || '', phone: req.body.phone || '', photo,
    order: req.body.order || 0, isActive: req.body.isActive === undefined ? true : parseBool(req.body.isActive),
  });
  await logActivity(req, { action: 'person_create', module: 'content', description: `Added ${person.type} "${person.name}"`, targetId: person._id });
  return sendCreated(res, { message: 'Person added', data: { person } });
});

export const updatePerson = asyncHandler(async (req, res) => {
  const person = await Person.findById(req.params.id);
  if (!person) throw ApiError.notFound('Person not found');
  ['type', 'name', 'designation', 'qualification', 'bio', 'message', 'email', 'phone', 'order'].forEach((f) => {
    if (req.body[f] !== undefined) person[f] = req.body[f];
  });
  if (req.body.isActive !== undefined) person.isActive = parseBool(req.body.isActive);
  if (req.body.photo !== undefined) person.photo = req.body.photo;
  if (req.file) {
    const uploaded = await uploadBuffer(req.file.buffer, { folder: 'people', resourceType: 'image', filename: req.file.originalname });
    person.photo = uploaded.url;
  }
  await person.save();
  await logActivity(req, { action: 'person_update', module: 'content', description: `Updated person "${person.name}"`, targetId: person._id });
  return sendSuccess(res, { message: 'Person updated', data: { person } });
});

export const deletePerson = asyncHandler(async (req, res) => {
  const person = await Person.findById(req.params.id);
  if (!person) throw ApiError.notFound('Person not found');
  await person.deleteOne();
  await logActivity(req, { action: 'person_delete', module: 'content', description: `Deleted person "${person.name}"`, targetId: person._id });
  return sendSuccess(res, { message: 'Person deleted', data: { deleted: true } });
});

export const publicPeople = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.type) filter.type = req.query.type;
  const people = await Person.find(filter).sort({ order: 1, name: 1 }).lean();
  return sendSuccess(res, { data: { people } });
});

/* ----------------------------------- FAQ ---------------------------------- */

export const listFaqs = asyncHandler(async (_req, res) => {
  const faqs = await Faq.find().sort({ order: 1, createdAt: 1 }).lean();
  return sendSuccess(res, { data: { faqs } });
});

export const createFaq = asyncHandler(async (req, res) => {
  const faq = await Faq.create({
    question: req.body.question, answer: req.body.answer, category: req.body.category || 'General',
    order: req.body.order || 0, isActive: req.body.isActive === undefined ? true : parseBool(req.body.isActive),
  });
  await logActivity(req, { action: 'faq_create', module: 'content', description: 'Added FAQ', targetId: faq._id });
  return sendCreated(res, { message: 'FAQ added', data: { faq } });
});

export const updateFaq = asyncHandler(async (req, res) => {
  const faq = await Faq.findById(req.params.id);
  if (!faq) throw ApiError.notFound('FAQ not found');
  ['question', 'answer', 'category', 'order'].forEach((f) => { if (req.body[f] !== undefined) faq[f] = req.body[f]; });
  if (req.body.isActive !== undefined) faq.isActive = parseBool(req.body.isActive);
  await faq.save();
  await logActivity(req, { action: 'faq_update', module: 'content', description: 'Updated FAQ', targetId: faq._id });
  return sendSuccess(res, { message: 'FAQ updated', data: { faq } });
});

export const deleteFaq = asyncHandler(async (req, res) => {
  const faq = await Faq.findById(req.params.id);
  if (!faq) throw ApiError.notFound('FAQ not found');
  await faq.deleteOne();
  await logActivity(req, { action: 'faq_delete', module: 'content', description: 'Deleted FAQ', targetId: faq._id });
  return sendSuccess(res, { message: 'FAQ deleted', data: { deleted: true } });
});

export const publicFaqs = asyncHandler(async (_req, res) => {
  const faqs = await Faq.find({ isActive: true }).sort({ order: 1, createdAt: 1 }).lean();
  return sendSuccess(res, { data: { faqs } });
});

/* --------------------------------- Gallery -------------------------------- */

export const listGallery = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.category) filter.category = req.query.category;
  const items = await GalleryItem.find(filter).sort({ order: 1, createdAt: -1 }).lean();
  return sendSuccess(res, { data: { items } });
});

export const createGalleryItem = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('Please select an image to upload');
  const uploaded = await uploadBuffer(req.file.buffer, { folder: 'gallery', resourceType: 'image', filename: req.file.originalname });
  const item = await GalleryItem.create({
    title: req.body.title, category: req.body.category || 'Campus', imageUrl: uploaded.url,
    publicId: uploaded.publicId, caption: req.body.caption || '', order: req.body.order || 0,
    isActive: req.body.isActive === undefined ? true : parseBool(req.body.isActive),
  });
  await logActivity(req, { action: 'gallery_create', module: 'content', description: `Added gallery image "${item.title}"`, targetId: item._id });
  return sendCreated(res, { message: 'Gallery image added', data: { item } });
});

export const updateGalleryItem = asyncHandler(async (req, res) => {
  const item = await GalleryItem.findById(req.params.id);
  if (!item) throw ApiError.notFound('Gallery item not found');
  ['title', 'category', 'caption', 'order'].forEach((f) => { if (req.body[f] !== undefined) item[f] = req.body[f]; });
  if (req.body.isActive !== undefined) item.isActive = parseBool(req.body.isActive);
  if (req.file) {
    if (item.publicId) await deleteStoredFile(item.publicId);
    const uploaded = await uploadBuffer(req.file.buffer, { folder: 'gallery', resourceType: 'image', filename: req.file.originalname });
    item.imageUrl = uploaded.url;
    item.publicId = uploaded.publicId;
  }
  await item.save();
  await logActivity(req, { action: 'gallery_update', module: 'content', description: `Updated gallery image "${item.title}"`, targetId: item._id });
  return sendSuccess(res, { message: 'Gallery image updated', data: { item } });
});

export const deleteGalleryItem = asyncHandler(async (req, res) => {
  const item = await GalleryItem.findById(req.params.id);
  if (!item) throw ApiError.notFound('Gallery item not found');
  if (item.publicId) await deleteStoredFile(item.publicId);
  await item.deleteOne();
  await logActivity(req, { action: 'gallery_delete', module: 'content', description: `Deleted gallery image "${item.title}"`, targetId: item._id });
  return sendSuccess(res, { message: 'Gallery image deleted', data: { deleted: true } });
});

export const publicGallery = asyncHandler(async (_req, res) => {
  const items = await GalleryItem.find({ isActive: true }).sort({ order: 1, createdAt: -1 }).lean();
  return sendSuccess(res, { data: { items } });
});

/* ------------------------------ Calendar events ---------------------------- */

export const listCalendarEvents = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.year) {
    const year = Number(req.query.year);
    filter.startDate = { $gte: new Date(Date.UTC(year, 0, 1)), $lte: new Date(Date.UTC(year, 11, 31, 23, 59, 59)) };
  }
  const events = await CalendarEvent.find(filter).sort({ startDate: 1 }).lean();
  return sendSuccess(res, { data: { events } });
});

export const createCalendarEvent = asyncHandler(async (req, res) => {
  const event = await CalendarEvent.create({
    title: req.body.title, description: req.body.description || '', startDate: req.body.startDate,
    endDate: req.body.endDate || undefined, category: req.body.category || 'Academic',
    isActive: req.body.isActive === undefined ? true : parseBool(req.body.isActive),
  });
  await logActivity(req, { action: 'calendar_create', module: 'content', description: `Added calendar event "${event.title}"`, targetId: event._id });
  return sendCreated(res, { message: 'Calendar event added', data: { event } });
});

export const updateCalendarEvent = asyncHandler(async (req, res) => {
  const event = await CalendarEvent.findById(req.params.id);
  if (!event) throw ApiError.notFound('Calendar event not found');
  ['title', 'description', 'startDate', 'endDate', 'category'].forEach((f) => { if (req.body[f] !== undefined) event[f] = req.body[f] || undefined; });
  if (req.body.isActive !== undefined) event.isActive = parseBool(req.body.isActive);
  await event.save();
  await logActivity(req, { action: 'calendar_update', module: 'content', description: `Updated calendar event "${event.title}"`, targetId: event._id });
  return sendSuccess(res, { message: 'Calendar event updated', data: { event } });
});

export const deleteCalendarEvent = asyncHandler(async (req, res) => {
  const event = await CalendarEvent.findById(req.params.id);
  if (!event) throw ApiError.notFound('Calendar event not found');
  await event.deleteOne();
  await logActivity(req, { action: 'calendar_delete', module: 'content', description: `Deleted calendar event "${event.title}"`, targetId: event._id });
  return sendSuccess(res, { message: 'Calendar event deleted', data: { deleted: true } });
});

export const publicCalendar = asyncHandler(async (_req, res) => {
  const events = await CalendarEvent.find({ isActive: true }).sort({ startDate: 1 }).lean();
  return sendSuccess(res, { data: { events } });
});

/* ------------------------------ Important links ---------------------------- */

export const listLinks = asyncHandler(async (_req, res) => {
  const links = await ImportantLink.find().sort({ order: 1, label: 1 }).lean();
  return sendSuccess(res, { data: { links } });
});

export const createLink = asyncHandler(async (req, res) => {
  const link = await ImportantLink.create({
    label: req.body.label, url: req.body.url, description: req.body.description || '',
    order: req.body.order || 0, isActive: req.body.isActive === undefined ? true : parseBool(req.body.isActive),
    openInNewTab: req.body.openInNewTab === undefined ? true : parseBool(req.body.openInNewTab),
  });
  await logActivity(req, { action: 'link_create', module: 'content', description: `Added important link "${link.label}"`, targetId: link._id });
  return sendCreated(res, { message: 'Important link added', data: { link } });
});

export const updateLink = asyncHandler(async (req, res) => {
  const link = await ImportantLink.findById(req.params.id);
  if (!link) throw ApiError.notFound('Link not found');
  ['label', 'url', 'description', 'order'].forEach((f) => { if (req.body[f] !== undefined) link[f] = req.body[f]; });
  if (req.body.isActive !== undefined) link.isActive = parseBool(req.body.isActive);
  if (req.body.openInNewTab !== undefined) link.openInNewTab = parseBool(req.body.openInNewTab);
  await link.save();
  await logActivity(req, { action: 'link_update', module: 'content', description: `Updated link "${link.label}"`, targetId: link._id });
  return sendSuccess(res, { message: 'Important link updated', data: { link } });
});

export const deleteLink = asyncHandler(async (req, res) => {
  const link = await ImportantLink.findById(req.params.id);
  if (!link) throw ApiError.notFound('Link not found');
  await link.deleteOne();
  await logActivity(req, { action: 'link_delete', module: 'content', description: `Deleted link "${link.label}"`, targetId: link._id });
  return sendSuccess(res, { message: 'Important link deleted', data: { deleted: true } });
});

export const publicLinks = asyncHandler(async (_req, res) => {
  const links = await ImportantLink.find({ isActive: true }).sort({ order: 1, label: 1 }).lean();
  return sendSuccess(res, { data: { links } });
});

/* --------------------------------- Homepage -------------------------------- */

export const publicHome = asyncHandler(async (_req, res) => {
  const now = new Date();
  const [notices, featuredCourses, links, about, counts, gallery] = await Promise.all([
    Notice.find({
      isPublished: true, publishDate: { $lte: now },
      $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
    }).select('title slug category summary publishDate isPinned attachment.url').sort({ isPinned: -1, publishDate: -1 }).limit(6).lean(),
    Course.find({ isActive: true }).select('name code level durationMonths structure totalTerms description fees seats isFeatured').sort({ isFeatured: -1, order: 1 }).limit(6).lean(),
    ImportantLink.find({ isActive: true }).sort({ order: 1 }).limit(8).lean(),
    Page.findOne({ key: 'about' }).select('title subtitle body').lean(),
    Promise.all([
      Student.countDocuments({ status: 'active' }),
      Course.countDocuments({ isActive: true }),
      Centre.countDocuments({ isActive: true }),
    ]),
    GalleryItem.find({ isActive: true }).sort({ order: 1 }).limit(6).lean(),
  ]);
  return sendSuccess(res, {
    data: {
      notices,
      courses: featuredCourses,
      links,
      about,
      gallery,
      stats: { students: counts[0], courses: counts[1], centres: counts[2] },
      university: config.university,
    },
  });
});

export const publicSite = asyncHandler(async (_req, res) => {
  const [pages, people, faqs, gallery, events, links] = await Promise.all([
    Page.find().lean(),
    Person.find({ isActive: true }).sort({ order: 1 }).lean(),
    Faq.find({ isActive: true }).sort({ order: 1 }).lean(),
    GalleryItem.find({ isActive: true }).sort({ order: 1 }).lean(),
    CalendarEvent.find({ isActive: true }).sort({ startDate: 1 }).lean(),
    ImportantLink.find({ isActive: true }).sort({ order: 1 }).lean(),
  ]);
  return sendSuccess(res, {
    data: { pages, people, faqs, gallery, events, links, university: config.university, pageKeys: PAGE_KEYS },
  });
});

export { parsePagination, buildMeta, escapeRegex };
