<script setup lang="ts">
defineProps<{ section: string; title: string; description: string }>()
</script>

<template>
  <header class="page-heading">
    <div>
      <div class="section"><i aria-hidden="true"></i>{{ section }}</div>
      <h1>{{ title }}</h1>
      <p>{{ description }}</p>
    </div>
    <div v-if="$slots.actions" class="actions"><slot name="actions" /></div>
  </header>
</template>

<style scoped lang="scss">
@use '../../styles/breakpoints' as bp;
@use '../../styles/mixins';

.page-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 18px;
  margin: 2px 0 24px;
}

.section {
  @include mixins.centered-row(8px);
  color: var(--mist-muted);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: .11em;

  i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--mist-accent);
    box-shadow: 0 0 13px color-mix(in srgb, var(--mist-accent) 68%, transparent);
  }
}

h1 {
  margin: 8px 0 5px;
  color: var(--mist-text);
  font-size: clamp(30px, 4.5vw, 44px);
  line-height: 1.17;
  letter-spacing: -.055em;
  font-weight: 740;
}

p {
  margin: 0;
  color: var(--mist-muted);
  font-size: 13px;
  line-height: 1.65;
}

.actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

@media (max-width: bp.$page-heading-max) {
  .page-heading {
    margin-bottom: 17px;
    gap: 11px;
  }
}
</style>
