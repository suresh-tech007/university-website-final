import mongoose from 'mongoose';
import { PERSON_TYPES } from '../config/constants.js';

const personSchema = new mongoose.Schema(
  {
    type: { type: String, enum: PERSON_TYPES, required: true, index: true },
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 150 },
    designation: { type: String, required: [true, 'Designation is required'], trim: true, maxlength: 150 },
    qualification: { type: String, default: '', trim: true },
    bio: { type: String, default: '', trim: true },
    message: { type: String, default: '', trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    photo: { type: String, default: '' },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Person', personSchema);
