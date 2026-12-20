import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import config from './env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let memoryServer = null;

const isMemoryUri = (uri) => ['memory', 'mongodb-memory', 'memory://'].includes(String(uri || '').trim().toLowerCase());

/**
 * Zero-install local mode.
 *
 * When MONGODB_URI=memory the API starts a bundled MongoDB server
 * (mongodb-memory-server) and persists its data files in backend/.mongodb-data,
 * so the project can be evaluated on a machine without MongoDB installed.
 * Data survives restarts of the API. Use a real MongoDB / Atlas URI in production.
 */
async function startMemoryServer() {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const dbPath = path.resolve(__dirname, '../../.mongodb-data');
  fs.mkdirSync(dbPath, { recursive: true });
  memoryServer = await MongoMemoryServer.create({
    instance: { dbPath, storageEngine: 'wiredTiger' },
  });
  // eslint-disable-next-line no-console
  console.log(`[db] local MongoDB memory server started (persistent data in ${dbPath})`);
  return memoryServer.getUri('wbbvet');
}

export async function connectDB(uri = config.mongoUri) {
  mongoose.set('strictQuery', true);
  const memory = isMemoryUri(uri);
  const target = memory ? await startMemoryServer() : uri;
  await mongoose.connect(target, {
    serverSelectionTimeoutMS: 10000,
    autoIndex: config.env !== 'production',
    // Prefer IPv4 when connecting to Atlas so hosts without outbound IPv6
    // (including some PaaS runtimes) do not fail on AAAA records.
    ...(memory ? {} : { family: 4 }),
  });
  await migrateResultSheets();
  return mongoose.connection;
}

/**
 * Idempotent data migration for the enhanced result workflow.
 * - Published sheets created before verification existed are marked verified
 *   (they were already published and are treated as approved records).
 * - Every sheet gets a marksheet number and version.
 * - Published sheets that were later corrected keep their old versions.
 */
async function migrateResultSheets() {
  try {
    const Result = mongoose.model('Result');
    const { uniqueMarksheetNumber } = await import('../services/resultService.js');
    await Result.updateMany(
      { isPublished: true, verified: { $ne: true } },
      { $set: { verified: true } }
    );
    const missing = await Result.find({ $or: [{ marksheetNumber: { $exists: false } }, { marksheetNumber: '' }, { marksheetNumber: null }] });
    for (const sheet of missing) {
      // eslint-disable-next-line no-await-in-loop
      sheet.marksheetNumber = await uniqueMarksheetNumber(sheet);
      // eslint-disable-next-line no-await-in-loop
      await Result.updateOne({ _id: sheet._id }, { $set: { marksheetNumber: sheet.marksheetNumber } });
    }
    await Result.updateMany(
      { marksheetVersion: { $exists: false } },
      { $set: { marksheetVersion: 1 } }
    );
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn('[db] result migration skipped:', error.message);
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export default connectDB;
