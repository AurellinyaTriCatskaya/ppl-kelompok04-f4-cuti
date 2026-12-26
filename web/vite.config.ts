import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// /api dan /health diteruskan ke layanan F-4: UI dan API berbagi satu origin, dan layanan belum mengirim header CORS.
const API_URL = process.env.API_URL ?? 'http://localhost:3000'
// Login Kelompok 1 (AUTH_SOURCE=f1): /f1/... diteruskan ke layanan identitas F-1 tanpa awalan /f1.
const F1_URL = process.env.F1_URL ?? 'http://localhost:4100'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': API_URL,
      '/health': API_URL,
      '/f1': { target: F1_URL, rewrite: (p) => p.replace(/^\/f1/, '') },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/vitest-setup.ts'],
    // .spec, bukan .test: node --test di akar repo (uji layanan F-4) otomatis memungut *.test.ts.
    include: ['src/**/*.spec.{ts,tsx}'],
    css: false,
  },
})
