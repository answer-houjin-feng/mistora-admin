<script setup lang="ts">
import { MistProvider } from '@mistora/ui'
import { ConfigProvider } from 'ant-design-vue'
import zhCN from 'ant-design-vue/es/locale/zh_CN'
import { RouterView } from 'vue-router'
import AppShell from '@/layouts/AppShell.vue'
import { useThemeStore } from '@/stores/theme'
import '@/styles/shell.scss'

const theme = useThemeStore()
</script>

<template>
  <ConfigProvider :locale="zhCN">
    <MistProvider v-bind="theme.config">
      <AppShell>
        <RouterView />
      </AppShell>
    </MistProvider>
  </ConfigProvider>
</template>
