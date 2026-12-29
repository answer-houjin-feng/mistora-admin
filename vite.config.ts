import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [
    vue(),
    {
      // 两个图标包只声明了 MIT。上游 ant-design-icons/LICENSE 与 colors 使用同一份 Ant UED 声明。
      name: 'ant-icon-licenses',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const file = bundle['third-party-licenses.md']
          if (file?.type !== 'asset' || typeof file.source !== 'string') return
          const sections = file.source.split(/^## /m)
          const colors = sections.find(section => section.startsWith('@ant-design/colors - '))
          const notice = colors?.slice(colors.indexOf('\n')).trim()
          file.source = sections.map(section => {
            if (!/^@ant-design\/icons-(svg|vue) - [\d.]+ \(MIT\)$/.test(section.trim())) return section
            if (!notice?.includes('2018-present Ant UED')) this.error('请核对 Ant Design Icons 的 MIT 许可')
            return `${section.trim()}\n\n${notice}\n\n`
          }).join('## ')
        },
      },
    },
  ],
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
