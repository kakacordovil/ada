/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// O site é servido em https://kakacordovil.github.io/ada/ → base = '/ada/'.
// Para outro repositório/domínio: defina VITE_BASE (ex.: VITE_BASE=/ pnpm build).
const base = process.env.VITE_BASE ?? '/ada/';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
