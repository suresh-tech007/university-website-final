import mongoose from 'mongoose';
import { DOCUMENT_CATEGORIES } from '../config/constants.js';

const documentSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Document title is required'], trim: true, maxlength: 240 },
    category: { type: String, enum: DOCUMENT_CATEGORIES, default: 'Other Documents', index: true },
    description: { type: String, default: '', trim: true, maxlength: 600 },
    file: {
      url: { type: String, required: true },
      publicId: { type: String, default: '' },
      originalName: { type: String, default: '' },
      mimeType: { type: String, default: '' },
      size: { type: Number, default: 0 },
    },
    downloads: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('Document', documentSchema);
