import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const bool = (value, fallback = false) => {
  if (value === undefined || value === '') return fallback;
  return ['true', '1', 'yes'].includes(String(value).toLowerCase());
};

const trimSlash = (value) => String(value || '').trim().replace(/\/+$/, '');

const env = process.env.NODE_ENV || 'development';
const isProduction = env === 'production';

const DEV_ACCESS_SECRET = 'dev-access-secret-change-me-please-1234567890';
const DEV_REFRESH_SECRET = 'dev-refresh-secret-change-me-please-1234567890';

const port = Number(process.env.PORT || 5000);
const accessSecret = process.env.JWT_ACCESS_SECRET || (isProduction ? '' : DEV_ACCESS_SECRET);
const refreshSecret = process.env.JWT_REFRESH_SECRET || (isProduction ? '' : DEV_REFRESH_SECRET);

// Public origin of the React app. Required in production because it is used for
// CORS, QR-code verification links and seeded public links.
const clientUrl = trimSlash(process.env.CLIENT_URL || (isProduction ? '' : 'http://localhost:5173'));
const sameSite = String(process.env.COOKIE_SAME_SITE || (isProduction ? 'none' : 'lax')).trim().toLowerCase();
// Cross-site cookies (Vercel frontend -> Render API) require SameSite=None, which
// browsers only accept together with the Secure flag.
const secureCookie = bool(process.env.COOKIE_SECURE, isProduction) || sameSite === 'none';

// Exact browser origins allowed to call the API with credentials.
// Production: CLIENT_URL (+ optional comma-separated CORS_ORIGINS for previews/domains).
// Development/test: also allow the local Vite origins.
const corsOrigins = [...new Set([
  clientUrl,
  ...String(process.env.CORS_ORIGINS || '').split(',').map(trimSlash).filter(Boolean),
  ...(isProduction ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']),
].filter(Boolean))];

const storage = {
  driver: (process.env.STORAGE_DRIVER || 'local').toLowerCase(),
  cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  apiKey: process.env.CLOUDINARY_API_KEY || '',
  apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  folder: process.env.CLOUDINARY_FOLDER || 'wbbvet',
};

if (isProduction) {
  const problems = [];
  if (!accessSecret || accessSecret.length < 32 || accessSecret.includes('change-me')) {
    problems.push('JWT_ACCESS_SECRET must be a random string of at least 32 characters');
  }
  if (!refreshSecret || refreshSecret.length < 32 || refreshSecret.includes('change-me')) {
    problems.push('JWT_REFRESH_SECRET must be a random string of at least 32 characters');
  }
  if (accessSecret && accessSecret === refreshSecret) {
    problems.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different');
  }
  const mongoUri = String(process.env.MONGODB_URI || '').trim();
  if (!mongoUri || ['memory', 'mongodb-memory', 'memory://'].includes(mongoUri.toLowerCase())) {
    problems.push('MONGODB_URI must be a MongoDB Atlas (or other production) connection string');
  }
  if (!clientUrl || !/^https:\/\//i.test(clientUrl)) {
    problems.push('CLIENT_URL must be the public HTTPS URL of the frontend (used for CORS and QR codes)');
  }
  if (!['lax', 'strict', 'none'].includes(sameSite)) {
    problems.push('COOKIE_SAME_SITE must be one of: lax, strict, none');
  }
  if (!['cloudinary', 'local'].includes(storage.driver)) {
    problems.push('STORAGE_DRIVER must be either "cloudinary" or "local"');
  }
  if (storage.driver === 'cloudinary' && !(storage.cloudName && storage.apiKey && storage.apiSecret)) {
    problems.push('STORAGE_DRIVER=cloudinary requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET');
  }
  if (problems.length) {
    throw new Error(`Invalid production configuration:\n- ${problems.join('\n- ')}`);
  }
}

export const config = {
  env,
  isProduction,
  port,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/wbbvet',
  clientUrl,
  corsOrigins,
  // Render exposes the public service URL automatically as RENDER_EXTERNAL_URL.
  apiPublicUrl: trimSlash(process.env.API_PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${port}`),
  jwt: {
    accessSecret,
    refreshSecret,
    accessTtl: process.env.ACCESS_TOKEN_TTL || '30m',
    refreshTtl: process.env.REFRESH_TOKEN_TTL || '7d',
  },
  cookie: {
    secure: secureCookie,
    sameSite,
  },
  storage,
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 10),
  seed: {
    adminName: process.env.SEED_ADMIN_NAME || 'University Administrator',
    adminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@wbbvet.ac.in',
    adminPassword: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
  },
  publicResultsEnabled: bool(process.env.PUBLIC_RESULTS_ENABLED, true),
  university: {
    name: 'WBBVET University',
    shortName: 'WBBVET',
    tagline: 'Skill Development, Vocational Education & Training',
    address: 'Campus: NH-12 (Old NH-34), Dist. Murshidabad, West Bengal, Pin-742165',
    email: 'info@wbbvet.ac.in',
    phone: '+91 3482 000 000',
  },
};

export default config;
