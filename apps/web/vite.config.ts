import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const API = process.env.UCOP_API ?? 'http://127.0.0.1:3333';

export default defineConfig({
  plugins: [react()],
  // Telas, fichas e estilos vêm do pacote comum (packages/ui).
  resolve: { alias: { '@ui': fileURLToPath(new URL('../../packages/ui/src', import.meta.url)), '@client': fileURLToPath(new URL('../../packages/client/src', import.meta.url)) } },
  publicDir: fileURLToPath(new URL('../../packages/ui/public', import.meta.url)),
  build: {
    // Os dados 3D (three.js) ficam num pedaço próprio, carregado só na primeira rolagem.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          konva: ['konva', 'react-konva'],
        },
      },
    },
  },
  server: {
    port: 5175,
    proxy: {
      '/api': API,
      '/uploads': API,
      '/socket.io': { target: API, ws: true },
    },
  },
});
