import mongoose from 'mongoose';
import { NOTICE_CATEGORIES } from '../config/constants.js';

const noticeSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Notice title is required'], trim: true, maxlength: 240 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: { type: String, enum: NOTICE_CATEGORIES, default: 'General', index: true },
    summary: { type: String, default: '', trim: true, maxlength: 500 },
    content: { type: String, required: [true, 'Notice content is required'], trim: true },
    attachment: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
      originalName: { type: String, default: '' },
      size: { type: Number, default: 0 },
    },
    publishDate: { type: Date, default: Date.now, index: true },
    expiryDate: { type: Date, default: null },
    isPublished: { type: Boolean, default: true, index: true },
    isPinned: { type: Boolean, default: false },
    views: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

noticeSchema.index({ isPublished: 1, publishDate: -1 });

export default mongoose.model('Notice', noticeSchema);
