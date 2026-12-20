import mongoose from 'mongoose';

const centreSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Centre name is required'], trim: true, maxlength: 180, unique: true },
    code: { type: String, required: [true, 'Centre code is required'], trim: true, uppercase: true, unique: true },
    address: {
      line1: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      district: { type: String, required: true, trim: true },
      state: { type: String, default: 'West Bengal', trim: true },
      pincode: { type: String, required: true, trim: true },
    },
    contactPerson: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    capacity: { type: Number, default: 0, min: 0 },
    establishedAt: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true, index: true },
    description: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

export default mongoose.model('Centre', centreSchema);
