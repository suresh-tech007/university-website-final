import mongoose from 'mongoose';
import { GALLERY_CATEGORIES } from '../config/constants.js';

const galleryItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, enum: GALLERY_CATEGORIES, default: 'Campus', index: true },
    imageUrl: { type: String, required: true },
    publicId: { type: String, default: '' },
    caption: { type: String, default: '', trim: true },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('GalleryItem', galleryItemSchema);
