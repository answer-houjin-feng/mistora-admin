<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { BookOpen, ChevronLeft, ChevronRight, Search } from '@lucide/vue'
import { Button as MistButton, CopyText, GlassCard, Input as MistInput, Select as MistSelect } from '@mistora/ui'
import { componentCatalog, type ComponentCategory, type ComponentInfo, type ComponentKey } from '@mistora/ui/catalog'

const PAGE_SIZE = 6
const ALL_CATEGORIES = 'all'
const categories = [...new Set<ComponentCategory>(componentCatalog.map(item => item.category))]
const categoryOptions = [
  { value: ALL_CATEGORIES, label: '所有分类' },
  ...categories.map(value => ({ value, label: value })),
]
const normalizeSearch = (value: string) => value.normalize('NFKC').toLowerCase().trim()
const searchableCatalog = componentCatalog.map(item => ({
  item,
  searchText: normalizeSearch([item.name, item.label, item.description, item.category].join(' ')),
}))

const query = ref('')
const category = ref<ComponentCategory | typeof ALL_CATEGORIES>(ALL_CATEGORIES)
const page = ref(1)
const selectedKey = ref<ComponentKey>()
const hasFilters = computed(() => Boolean(normalizeSearch(query.value) || category.value !== ALL_CATEGORIES))
const matches = computed(() => {
  const terms = normalizeSearch(query.value).split(/\s+/).filter(Boolean)
  return searchableCatalog.filter(({ item, searchText }) =>
    (category.value === ALL_CATEGORIES || item.category === category.value) &&
    terms.every(term => searchText.includes(term)),
  ).map(({ item }) => item)
})
const pageCount = computed(() => Math.max(1, Math.ceil(matches.value.length / PAGE_SIZE)))
const pageItems = computed(() => matches.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))
const selected = computed(() => pageItems.value.find(item => item.key === selectedKey.value) ?? pageItems.value[0])
const importStatement = computed(() => selected.value ? `import { ${selected.value.name} } from '@mistora/ui'` : '')

watch([query, category], () => {
  page.value = 1
  selectedKey.value = undefined
}, { flush: 'sync' })

function clearFilters() {
  query.value = ''
  category.value = ALL_CATEGORIES
}

function selectComponent(item: ComponentInfo) {
  selectedKey.value = item.key
}
</script>

<template>
  <GlassCard class="catalog" role="region" aria-labelledby="component-catalog-heading">
    <header class="catalog-header">
      <span class="catalog-icon" aria-hidden="true"><BookOpen :size="18" :stroke-width="1.65" /></span>
      <div>
        <h2 id="component-catalog-heading">组件目录</h2>
        <p>按名称或用途查找当前库中的组件，查看用法并复制导入语句。</p>
      </div>
      <span class="library-count"><strong>{{ componentCatalog.length }}</strong> 项组件</span>
    </header>

    <div class="catalog-controls">
      <MistInput v-model:value="query" class="catalog-search" aria-label="搜索组件目录" placeholder="搜索组件名称或用途" allow-clear>
        <template #prefix><Search :size="15" aria-hidden="true" /></template>
      </MistInput>
      <MistSelect v-model:value="category" class="catalog-category" aria-label="目录分类" :options="categoryOptions" />
      <MistButton html-type="button" :disabled="!hasFilters" @click="clearFilters">清空筛选</MistButton>
    </div>

    <div class="catalog-results" role="status">找到 <strong>{{ matches.length }}</strong> / {{ componentCatalog.length }} 项组件</div>
    <div v-if="selected" class="catalog-content">
      <ul class="catalog-list" aria-label="组件搜索结果">
        <li v-for="item in pageItems" :key="item.key">
          <button class="catalog-entry" type="button" :aria-pressed="item.key === selected.key" aria-controls="catalog-reference" @click="selectComponent(item)">
            <code>{{ item.name }}</code>
            <span>{{ item.label }}</span>
          </button>
        </li>
      </ul>

      <section id="catalog-reference" class="catalog-reference" aria-labelledby="catalog-component-name">
        <div class="reference-meta">
          <span>{{ selected.category }}</span>
          <span>{{ selected.kind === 'ant' ? 'Ant Design Vue 适配' : 'Mistora 增强' }}</span>
        </div>
        <h3 id="catalog-component-name">{{ selected.name }}<small>{{ selected.label }}</small></h3>
        <p>{{ selected.description }}</p>
        <CopyText :key="selected.key" class="catalog-copy" :text="importStatement" copy-label="复制导入语句">
          <template #default="{ text }"><code>{{ text }}</code></template>
        </CopyText>
      </section>

      <nav v-if="pageCount > 1" class="catalog-pages" aria-label="组件目录分页">
        <MistButton html-type="button" size="small" :disabled="page === 1" @click="page -= 1">
          <span class="page-button"><ChevronLeft :size="14" aria-hidden="true" />上一页</span>
        </MistButton>
        <span aria-live="polite">第 {{ page }} / {{ pageCount }} 页</span>
        <MistButton html-type="button" size="small" :disabled="page === pageCount" @click="page += 1">
          <span class="page-button">下一页<ChevronRight :size="14" aria-hidden="true" /></span>
        </MistButton>
      </nav>
    </div>
    <div v-else class="catalog-empty">
      <strong>没有找到匹配的组件</strong>
      <p>试试组件的英文名、中文名或用途，例如「虚拟」或「日期」。</p>
    </div>
  </GlassCard>
</template>

<style scoped lang="scss">
@use '../../styles/breakpoints' as bp;
@use '../../styles/mixins';

.catalog {
  min-width: 0;
  padding: clamp(13px, 2.3vw, 24px);
}

.catalog-header {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
}

.catalog-icon {
  display: grid;
  place-items: center;
  width: 39px;
  height: 39px;
  border-radius: 13px;
  color: var(--mist-accent);
  background: color-mix(in srgb, var(--mist-accent) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--mist-accent) 24%, transparent);
}

.catalog-header h2 {
  margin: 0;
  color: var(--mist-text);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -.02em;
}

.catalog-header p,
.catalog-empty p {
  margin: 4px 0 0;
  color: var(--mist-muted);
  font-size: 12px;
  line-height: 1.55;
}

.library-count {
  align-self: start;
  display: flex;
  align-items: baseline;
  gap: 4px;
  padding: 5px 9px;
  border: 1px solid var(--mist-border);
  background: color-mix(in srgb, var(--mist-soft) 65%, transparent);
  border-radius: 9px;
  color: var(--mist-muted);
  font-size: 11px;
  white-space: nowrap;

  strong {
    color: var(--mist-text);
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }
}

.catalog-controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(116px, .31fr) auto;
  gap: 7px;
  margin-top: 15px;
}

.catalog-search,
.catalog-category {
  width: 100%;
  min-width: 0;
}

.catalog-results {
  margin: 11px 0 7px;
  color: var(--mist-muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;

  strong {
    color: var(--mist-text);
  }
}

.catalog-content {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  align-items: start;
  gap: 9px 12px;
}

.catalog-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.catalog-entry {
  display: grid;
  align-content: center;
  gap: 3px;
  width: 100%;
  height: 100%;
  min-height: 49px;
  min-width: 0;
  padding: 6px 9px;
  text-align: left;
  color: var(--mist-text);
  background: color-mix(in srgb, var(--mist-soft) 53%, transparent);
  border: 1px solid var(--mist-border);
  border-radius: 10px;
  cursor: pointer;
  transition: background .18s, border-color .18s;

  &:hover {
    background: var(--mist-soft);
  }

  &[aria-pressed="true"] {
    background: color-mix(in srgb, var(--mist-accent) 11%, var(--mist-soft));
    border-color: color-mix(in srgb, var(--mist-accent) 68%, var(--mist-border));
    box-shadow: inset 2px 0 var(--mist-accent);
  }

  &:focus-visible {
    outline: 2px solid var(--mist-accent);
    outline-offset: 2px;
  }

  code {
    font-size: 12px;
    font-weight: 650;
    overflow-wrap: anywhere;
  }

  span {
    color: var(--mist-muted);
    font-size: 11px;
  }
}

.catalog-reference {
  grid-column: 2;
  grid-row: 1 / span 2;
  display: grid;
  align-content: start;
  gap: 8px;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--mist-border);
  border-radius: 12px;
  background: radial-gradient(ellipse at top right, color-mix(in srgb, var(--mist-accent) 12%, transparent), transparent 73%), color-mix(in srgb, var(--mist-soft) 57%, transparent);
}

.reference-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 8px;
  color: var(--mist-muted);
  font-size: 11px;

  span:first-child {
    font-weight: 650;
    color: var(--mist-text);
  }
}

.catalog-reference h3 {
  margin: 0;
  color: var(--mist-text);
  font-size: 17px;
  line-height: 1.3;
  letter-spacing: -.025em;
  overflow-wrap: anywhere;

  small {
    display: inline-block;
    margin-inline-start: 7px;
    color: var(--mist-muted);
    font-size: 11px;
    font-weight: 500;
  }
}

.catalog-reference p {
  margin: 0;
  color: var(--mist-text);
  font-size: 12px;
  line-height: 1.6;
}

.catalog-copy {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 8px;

  :deep(.mist-copy-text-value) {
    flex: 1 0 100%;
    min-width: 0;
  }

  code {
    display: block;
    padding: 5px 7px;
    color: var(--mist-text);
    background: var(--mist-surface);
    border: 1px solid var(--mist-border);
    border-radius: 6px;
    font-size: 11px;
    line-height: 1.55;
    overflow-wrap: anywhere;
  }

  :deep(.mist-copy-text-feedback) {
    color: var(--mist-muted);
    font-size: 11px;
  }
}

.catalog-pages {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  color: var(--mist-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.page-button {
  @include mixins.centered-row(2px);
}

.catalog-empty {
  padding: 17px 12px;
  border: 1px dashed var(--mist-border);
  border-radius: 10px;
  color: var(--mist-text);
  font-size: 13px;
}

@media (max-width: bp.$catalog-stack-max) {
  .catalog-content {
    grid-template-columns: minmax(0, 1fr);
  }

  .catalog-reference {
    grid-column: auto;
    grid-row: auto;
  }
}

@media (max-width: bp.$catalog-compact-max) {
  .catalog-header {
    gap: 7px;

    div {
      display: contents;
    }

    p {
      grid-column: 1 / -1;
      grid-row: 2;
      margin-top: 0;
    }
  }

  .catalog-icon {
    width: 32px;
    height: 32px;
    border-radius: 10px;
  }

  .library-count {
    align-self: center;
  }

  .catalog-controls {
    grid-template-columns: minmax(0, 1fr) auto;
    margin-top: 11px;
  }

  .catalog-search {
    grid-column: 1 / -1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .catalog-entry {
    transition: none;
  }
}
</style>
