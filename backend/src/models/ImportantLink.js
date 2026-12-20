import mongoose from 'mongoose';

const importantLinkSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 160 },
    url: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    openInNewTab: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('ImportantLink', importantLinkSchema);
