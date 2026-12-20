import mongoose from 'mongoose';

const calendarEventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 240 },
    description: { type: String, default: '', trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    category: { type: String, default: 'Academic', trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

calendarEventSchema.index({ startDate: 1 });

export default mongoose.model('CalendarEvent', calendarEventSchema);
