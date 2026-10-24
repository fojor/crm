/// <reference types="vitest" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(({ mode }) => {
  const rootEnv = loadEnv(mode, path.resolve(__dirname, '../../'), ['']);
  const monoToken = rootEnv.MONO_TOKEN || rootEnv.VITE_MONO_TOKEN || '';
  const npApiKey = rootEnv.NOVA_POSHTA_API_KEY || rootEnv.VITE_NOVA_POSHTA_API_KEY || '';

  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_MONO_TOKEN': JSON.stringify(monoToken),
      'import.meta.env.VITE_NOVA_POSHTA_API_KEY': JSON.stringify(npApiKey),
    },
    server: {
      port: 5174,
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
    },
  };
});
