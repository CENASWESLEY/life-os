import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Test traces and scratch HTML are not application entry points.
  optimizeDeps: { entries: ['index.html'] },
  server: {
    watch: { ignored: ['**/work/**', '**/test-results/**', '**/playwright-report/**'] },
  },
})
