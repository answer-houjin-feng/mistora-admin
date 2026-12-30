<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Moon, Sun } from '@lucide/vue'
import { Notification } from '@mistora/ui'
import { appTitle } from '@/app.config'
import { useNoticeStore } from '@/stores/notices'
import { useThemeStore } from '@/stores/theme'

const route = useRoute()
const theme = useThemeStore()
const notices = useNoticeStore()
const logoUrl = `${import.meta.env.BASE_URL}brand.svg`

const isDark = computed(() => theme.config.mode === 'dark')
const toggleLabel = computed(() => isDark.value ? '切换浅色模式' : '切换深色模式')

// hash 路由下不能直接跳到锚点，改为移动焦点。
function skipToMain(event: MouseEvent) {
  event.preventDefault()
  const main = document.getElementById('mistora-main')
  if (!main) return
  main.focus({ preventScroll: true })
  main.scrollIntoView({ block: 'start' })
}
</script>

<template>
  <div class="mistora-shell orders-shell">
    <a class="mistora-skip-link" href="#mistora-main" @click="skipToMain">跳至主内容</a>
    <div class="mistora-wallpaper" aria-hidden="true" />
    <div class="mistora-main orders-frame">
      <header class="mistora-topbar orders-topbar">
        <div class="orders-brand-group">
          <RouterLink to="/" class="orders-brand" :aria-label="`${appTitle}，返回首页`">
            <img :src="logoUrl" width="36" height="36" alt="" />
            <strong class="orders-brand-title">{{ appTitle }}</strong>
          </RouterLink>
          <span class="orders-divider" aria-hidden="true" />
          <span class="orders-current">{{ route.meta.title }}</span>
        </div>
        <button class="orders-theme-toggle" type="button" :aria-label="toggleLabel" :title="toggleLabel" @click="theme.toggleMode()">
          <Sun v-if="isDark" aria-hidden="true" /><Moon v-else aria-hidden="true" />
          <span>{{ isDark ? '浅色模式' : '深色模式' }}</span>
        </button>
      </header>
      <main id="mistora-main" class="mistora-page" tabindex="-1"><slot /></main>
    </div>
    <Notification
      v-if="notices.toast"
      v-model:open="notices.open"
      placement="bottomRight"
      type="success"
      :message="notices.toast.title"
      :description="notices.toast.description"
    />
  </div>
</template>
