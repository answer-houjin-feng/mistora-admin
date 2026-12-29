<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { GlassCard } from '@mistora/ui'
import PageHeading from '../shared/PageHeading.vue'
</script>

<template>
  <section class="workspace-page">
    <PageHeading section="工作台" title="没有这个页面" description="这个地址不存在。权限不足时会回到概览，不会停在这里。" />
    <GlassCard class="panel panel-pad missing-card">
      <RouterLink class="missing-link" to="/">返回概览</RouterLink>
    </GlassCard>
  </section>
</template>

<style scoped src="../shared/pages.css"></style>
<style scoped>
.missing-card { margin-top: 8px; }
.missing-link { color: var(--mist-accent); font-weight: 650; }
</style>
