/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves the app under /<repo-name>/
export default defineConfig({
  base: '/drawingskilltree/',
  plugins: [react()],
  test: {
    environment: 'node',
  },
})
