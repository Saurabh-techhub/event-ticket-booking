import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Frontend se /api ki saari calls backend (localhost:3000) ko jaati hain
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})