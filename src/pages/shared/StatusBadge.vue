<script setup lang="ts">
defineProps<{ tone: 'green' | 'blue' | 'amber' | 'neutral' }>()
</script>

<template>
  <span class="status-badge" :data-tone="tone"><i aria-hidden="true"></i><slot /></span>
</template>

<style scoped lang="scss">
.status-badge {
  --dot: #8493ae;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  border-radius: 99px;
  padding: 3px 9px;
  color: var(--mist-text);
  background: color-mix(in srgb, var(--dot) 13%, transparent);
  font-size: 12px;

  &[data-tone="green"] {
    --dot: #26bd86;
  }

  &[data-tone="blue"] {
    --dot: #6897fd;
  }

  &[data-tone="amber"] {
    --dot: #d9952f;
  }
}

i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dot);
}
</style>
