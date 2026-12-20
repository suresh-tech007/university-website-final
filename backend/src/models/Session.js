import mongoose from 'mongoose';

/**
 * One document per login session. The refresh token is stored hashed so that
 * a database leak cannot be used to hijack sessions. Sessions can be listed and
 * revoked by the user from the admin profile.
 */
const sessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    userAgent: { type: String, default: '' },
    ip: { type: String, default: '' },
    lastUsedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('Session', sessionSchema);
