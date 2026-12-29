import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    dedupe: ['vue', 'ant-design-vue'],
  },
  build: {
    license: { fileName: 'third-party-licenses.md' },
    // Keep the WASM file fetchable on demand instead of embedding it in the worker.
    assetsInlineLimit: (path) => path.endsWith('.wasm') ? false : undefined,
  },
  test: { include: ['tests/**/*.test.ts'] },
})
