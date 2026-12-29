import { defineStore } from 'pinia'
import { ref } from 'vue'
import { createCache } from '@/utils/storage'

export interface ThemeConfig {
  mode: 'light' | 'dark'
  accent: string
  glass: boolean
  blur: number
  opacity: number
}

const defaults: ThemeConfig = {
  mode: 'light', accent: '#315FD9', glass: true, blur: 22, opacity: 0.68,
}

const cache = createCache('mistora:v1')
const preferenceKey = 'theme'

function normalize(value: unknown, base: ThemeConfig): ThemeConfig {
  if (!value || typeof value !== 'object') return { ...base }
  const { mode, accent, glass, blur, opacity } = value as Partial<ThemeConfig>
  return {
    mode: mode === 'dark' || mode === 'light' ? mode : base.mode,
    accent: typeof accent === 'string' && /^#[\da-f]{6}$/i.test(accent) ? accent : base.accent,
    glass: typeof glass === 'boolean' ? glass : base.glass,
    blur: typeof blur === 'number' && Number.isFinite(blur) ? Math.min(36, Math.max(0, blur)) : base.blur,
    opacity: typeof opacity === 'number' && Number.isFinite(opacity)
      ? Math.min(1, Math.max(0.4, opacity)) : base.opacity,
  }
}

export const useThemeStore = defineStore('theme', () => {
  const config = ref(normalize(cache.read(preferenceKey), defaults))

  function update(patch: Partial<ThemeConfig>) {
    config.value = normalize(patch, config.value)
    return cache.write(preferenceKey, config.value)
  }

  const toggleMode = () => update({ mode: config.value.mode === 'light' ? 'dark' : 'light' })
  const reset = () => update(defaults)
  return { config, update, toggleMode, reset }
})
