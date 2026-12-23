import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { cesiumEngine } from 'vite-plugin-cesium-engine';

const API_PROXY = {
  '/api': {
    target: 'http://127.0.0.1:3000',
    changeOrigin: true,
  },
  '/ops': {
    target: 'http://127.0.0.1:3000',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [svelte({ configFile: './svelte.config.js' }), cesiumEngine()],
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 3500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@cesium/engine') || id.includes('node_modules/cesium')) {
            return 'vendor-cesium';
          }
          if (id.includes('node_modules/svelte')) {
            return 'vendor-framework';
          }
          if (id.includes('node_modules/uplot') || id.includes('node_modules/@tanstack')) {
            return 'vendor-viz';
          }
          if (
            id.includes('node_modules/xstate') ||
            id.includes('node_modules/yjs') ||
            id.includes('node_modules/zod')
          ) {
            return 'vendor-state';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5180,
    strictPort: true,
    proxy: API_PROXY,
    fs: {
      deny: [
        '.env',
        '.env.*',
        '**/.git/**',
        '**/.gev-logs/**',
        '**/.gev-cache/**',
        '**/apps/server/dist/**',
        '**/data/*.sqlite*',
        '**/*.db',
      ],
    },
  },
  preview: {
    port: 5180,
    strictPort: true,
    proxy: API_PROXY,
  },
});
