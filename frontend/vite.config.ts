import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  build: {
    // The packages and typefaces that end up in the site ask to keep their notices.
    // The credits page links to this file. If its name changes, change it there too.
    license: { fileName: 'licences.txt' },
  },
  server: {
    // The browser only talks to this server, which passes /api/* to the backend.
    // Production will work the same way, so there is a single address.
    proxy: {
      '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:8000',
    },
  },
  test: {
    environment: 'jsdom',
  },
})
