import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Telas, fichas e estilos vêm do pacote comum (packages/ui).
const ui = fileURLToPath(new URL('../../packages/ui/src', import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@ui': ui, '@client': fileURLToPath(new URL('../../packages/client/src', import.meta.url)) } },
  publicDir: fileURLToPath(new URL('../../packages/ui/public', import.meta.url)),
  // Caminhos relativos: o Capacitor serve os arquivos de dentro do APK.
  base: './',
  server: { port: 5174 },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
  },
});
