import { v2 as cloudinary } from 'cloudinary';
import config from './env.js';

export const isCloudinaryEnabled = () =>
  config.storage.driver === 'cloudinary' &&
  Boolean(config.storage.cloudName && config.storage.apiKey && config.storage.apiSecret);

if (isCloudinaryEnabled()) {
  cloudinary.config({
    cloud_name: config.storage.cloudName,
    api_key: config.storage.apiKey,
    api_secret: config.storage.apiSecret,
    secure: true,
  });
}

export { cloudinary };
