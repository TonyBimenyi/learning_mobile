import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isNgrok = env.VITE_API_MODE === 'ngrok';
  // Public R2 bucket used for videos/thumbnails. The bucket sends no CORS
  // headers, so the dev server proxies it under the same origin.
  const r2Base = env.VITE_R2_PUBLIC_BASE || 'https://pub-7bec74a377474f4a91be2b8a72b2ee5c.r2.dev';

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      // In ngrok mode the app talks directly to the tunnel – no proxy needed
      proxy: isNgrok ? {} : {
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
        '/uploads': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
        '/media': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
        '/r2-media': {
          target: r2Base,
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/r2-media/, ''),
        },
      },
    },
  };
});
