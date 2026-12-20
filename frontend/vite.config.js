import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Where the Vite dev server proxies /api and /uploads. Change with VITE_API_PROXY_TARGET
  // (e.g. http://localhost:5001 when port 5000 is taken by macOS AirPlay Receiver).
  const proxyTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:5000';

  // A relative /api only works when the frontend and API share an origin. Warn on
  // production builds where the backend is hosted separately (e.g. Render).
  if (mode === 'production' && (!env.VITE_API_URL || env.VITE_API_URL === '/api')) {
    console.warn('[vite] WARNING: VITE_API_URL is not set to the absolute backend URL. The production build will call "/api" on the frontend origin.');
  }

  return {
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(process.cwd(), 'src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: proxyTarget, changeOrigin: true },
      '/uploads': { target: proxyTarget, changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          redux: ['@reduxjs/toolkit', 'react-redux'],
        },
      },
    },
  },
  };
});
