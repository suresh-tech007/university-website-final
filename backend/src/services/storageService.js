import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import config from '../config/env.js';
import { cloudinary, isCloudinaryEnabled } from '../config/cloudinary.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Local upload directory. Defaults to backend/uploads; set UPLOAD_DIR to a
// persistent volume (e.g. /var/data/uploads on a Render disk) in production.
export const UPLOAD_ROOT = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(__dirname, '../../uploads');

const safeName = (name = 'file') =>
  path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '-').slice(-80);

async function uploadToCloudinary(buffer, { folder = 'misc', resourceType = 'auto', filename }) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${config.storage.folder}/${folder}`,
        resource_type: resourceType,
        public_id: `${Date.now()}-${crypto.randomUUID()}`,
        use_filename: true,
        filename_override: safeName(filename),
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(buffer);
  });
}

async function uploadToLocal(buffer, { folder = 'misc', filename }) {
  const dir = path.join(UPLOAD_ROOT, folder);
  await fs.mkdir(dir, { recursive: true });
  const storedName = `${Date.now()}-${crypto.randomUUID()}-${safeName(filename)}`;
  await fs.writeFile(path.join(dir, storedName), buffer);
  return {
    url: `${config.apiPublicUrl}/uploads/${folder}/${storedName}`,
    publicId: `local:${folder}/${storedName}`,
  };
}

/**
 * Persists an uploaded buffer to Cloudinary when configured, otherwise to
 * local disk (development fallback). Returns { url, publicId }.
 */
export async function uploadBuffer(buffer, options = {}) {
  if (!buffer || !buffer.length) throw new Error('Empty file');
  if (isCloudinaryEnabled()) return uploadToCloudinary(buffer, options);
  return uploadToLocal(buffer, options);
}

export async function deleteStoredFile(publicId) {
  if (!publicId) return;
  try {
    if (publicId.startsWith('local:')) {
      const relative = publicId.slice('local:'.length);
      const filePath = path.join(UPLOAD_ROOT, relative);
      if (!filePath.startsWith(UPLOAD_ROOT)) return;
      await fs.unlink(filePath);
      return;
    }
    if (isCloudinaryEnabled()) {
      // Uploads use resource_type "auto"; Cloudinary resolves them to image/raw/video,
      // so try the likely types when deleting.
      const types = ['image', 'raw', 'video'];
      for (const resourceType of types) {
        // eslint-disable-next-line no-await-in-loop
        const result = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, invalidate: true });
        if (result?.result === 'ok') return;
      }
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('[storage] delete failed', error.message);
  }
}

export const storageInfo = () => ({
  driver: isCloudinaryEnabled() ? 'cloudinary' : 'local',
  maxUploadMb: config.maxUploadMb,
});

export default { uploadBuffer, deleteStoredFile, storageInfo };
