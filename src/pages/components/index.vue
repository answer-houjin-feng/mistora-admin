<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ArrowDown, ArrowUpRight, Layers3, SlidersHorizontal } from '@lucide/vue'
import {
  Button as AButton, Checkbox as ACheckbox, Descriptions as ADescriptions, DescriptionsItem as ADescriptionsItem,
  Drawer as ADrawer, Form as AForm, FormItem as AFormItem, Select as ASelect, Switch as ASwitch,
} from 'ant-design-vue'
import { GlassCard, ProTable } from '@mistora/ui'
import PageHeading from '../shared/PageHeading.vue'
import StatusBadge from '../shared/StatusBadge.vue'
import ComponentCatalog from './ComponentCatalog.vue'

type Level = '基础' | '业务' | '性能'
interface Example { id: string; name: string; level: Level; description: string; enabled: boolean }

const examples = ref<Example[]>([
  { id: 'glass', name: 'GlassCard', level: '基础', description: '带磨砂效果的容器，跟随全局主题。', enabled: true },
  { id: 'table', name: 'ProTable', level: '业务', description: '保留 Ant Design Vue 原生表格的列配置与插槽。', enabled: true },
  { id: 'virtual', name: 'VirtualTable', level: '性能', description: '根据可视区域渲染定高行，适合大数据列表。', enabled: false },
])
const columns = [
  { title: '组件', dataIndex: 'name', width: 128 },
  { title: '类别', dataIndex: 'level', width: 86 },
  { title: '状态', dataIndex: 'enabled', width: 94 },
  { title: '操作', key: 'action', align: 'right' as const, width: 80 },
]
const levelOptions = [
  { value: 'all', label: '全部类别' },
  ...['基础', '业务', '性能'].map(value => ({ value, label: value })),
]
const draft = reactive({ level: 'all', enabledOnly: false, compact: false })
const active = ref({ ...draft })
const selected = ref<Example>()
const draftEnabled = ref(false)
const feedback = ref('')
const exampleHeading = ref<HTMLElement>()
const visibleExamples = computed(() => examples.value.filter(example =>
  (active.value.level === 'all' || example.level === active.value.level) &&
  (!active.value.enabledOnly || example.enabled),
))
const resultDescription = computed(() => `本例展示 ${visibleExamples.value.length} 个组件。`)

function jumpToExample() {
  exampleHeading.value?.focus({ preventScroll: true })
  exampleHeading.value?.scrollIntoView({ block: 'start' })
}

function applyFilters() {
  active.value = { ...draft }
  feedback.value = `已应用表格设置。${resultDescription.value}`
}

function resetFilters() {
  Object.assign(draft, { level: 'all', enabledOnly: false, compact: false })
  applyFilters()
}

function openDrawer(id: string) {
  selected.value = examples.value.find(example => example.id === id)
  draftEnabled.value = selected.value?.enabled ?? false
}

function saveExample() {
  if (!selected.value) return
  const { id, name } = selected.value
  examples.value = examples.value.map(example => example.id === id ? { ...example, enabled: draftEnabled.value } : example)
  feedback.value = `${name} 已${draftEnabled.value ? '启用' : '停用'}。`
  selected.value = undefined
}
</script>

<template>
  <section class="workspace-page">
    <PageHeading section="设计系统" title="组件中心" description="查找 Mistora UI 组件，或试用表格、表单与抽屉的组合。">
      <template #actions>
        <a-button @click="jumpToExample"><span class="button-icon">跳到组合示例<ArrowDown aria-hidden="true" /></span></a-button>
      </template>
    </PageHeading>

    <ComponentCatalog />

    <section class="example-section" aria-labelledby="component-example-heading">
      <header class="example-heading">
        <h2 id="component-example-heading" ref="exampleHeading" tabindex="-1">组合示例</h2>
        <p>独立的三行使用示例，不是完整目录。可以配置表格，并在抽屉中修改每行的启用状态。</p>
      </header>
      <div class="demo-grid">
      <GlassCard class="panel panel-pad">
        <div class="panel-header">
          <div><h2>表格预览</h2><p>{{ resultDescription }} 打开任意详情可改变启用状态。</p></div>
          <span class="api-tag">ProTable</span>
        </div>
        <div class="table-area demo-table">
          <ProTable :size="active.compact ? 'small' : 'middle'" row-key="id" :columns="columns" :data-source="visibleExamples" :pagination="false" :scroll="{ x: 390 }" :locale="{ emptyText: '没有符合条件的组件' }">
            <template #bodyCell="{ column, record, text }">
              <strong v-if="column.dataIndex === 'name'" class="demo-name">{{ record.name }}</strong>
              <StatusBadge v-else-if="column.dataIndex === 'enabled'" :tone="record.enabled ? 'green' : 'neutral'">{{ record.enabled ? '已启用' : '未启用' }}</StatusBadge>
              <a-button v-else-if="column.key === 'action'" type="link" size="small" :aria-label="`查看 ${record.name} 详情`" @click="openDrawer(record.id)">
                <span class="button-icon">详情<ArrowUpRight /></span>
              </a-button>
              <template v-else>{{ text }}</template>
            </template>
          </ProTable>
        </div>
        <p class="demo-foot">本例通过 <code>#bodyCell</code> 渲染状态和操作列。</p>
      </GlassCard>

      <GlassCard class="panel panel-pad">
        <div class="panel-header panel-setup">
          <div><h2><SlidersHorizontal :size="16" />表格设置</h2><p>应用后会更新左侧示例，不影响其他页面。</p></div>
          <span class="api-tag">Form</span>
        </div>
        <a-form :model="draft" layout="vertical" class="setup-form" @finish="applyFilters">
          <a-form-item label="组件类别" html-for="example-level">
            <a-select id="example-level" v-model:value="draft.level" :options="levelOptions" />
          </a-form-item>
          <a-form-item>
            <a-checkbox v-model:checked="draft.enabledOnly">只显示已启用的组件</a-checkbox>
          </a-form-item>
          <a-form-item>
            <a-checkbox v-model:checked="draft.compact">使用紧凑行距</a-checkbox>
          </a-form-item>
          <div class="setup-actions">
            <a-button type="primary" html-type="submit">应用设置</a-button>
            <a-button @click="resetFilters">重置</a-button>
          </div>
        </a-form>
        <p class="demo-feedback" aria-live="polite">{{ feedback }}</p>
      </GlassCard>
      </div>
    </section>

    <a-drawer :open="Boolean(selected)" title="组件详情" width="min(420px, 100vw)" get-container=".mist-root" @close="selected = undefined">
      <template v-if="selected">
        <div class="drawer-intro">
          <span class="feature-icon"><Layers3 :size="17" /></span>
          <div><h2>{{ selected.name }}</h2><p>{{ selected.description }}</p></div>
        </div>
        <a-descriptions :column="1" bordered size="small">
          <a-descriptions-item label="组件类别">{{ selected.level }}</a-descriptions-item>
          <a-descriptions-item label="启用示例"><a-switch v-model:checked="draftEnabled" aria-label="启用示例" /></a-descriptions-item>
        </a-descriptions>
      </template>
      <template #footer>
        <div class="drawer-foot">
          <a-button @click="selected = undefined">关闭</a-button>
          <a-button type="primary" :disabled="draftEnabled === selected?.enabled" @click="saveExample">保存示例</a-button>
        </div>
      </template>
    </a-drawer>
  </section>
</template>

<style scoped lang="scss" src="../shared/pages.scss"></style>
<style scoped lang="scss">
@use '../../styles/breakpoints' as bp;
@use '../../styles/mixins';

.example-section {
  margin-top: 19px;
}

.example-heading {
  margin: 0 0 9px;

  h2 {
    margin: 0;
    color: var(--mist-text);
    font-size: 19px;
    letter-spacing: -.025em;
    scroll-margin-top: 86px;
  }

  p {
    margin: 4px 0 0;
    color: var(--mist-muted);
    font-size: 12px;
    line-height: 1.6;
  }
}

.feature-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 38px;
  height: 38px;
  border: 1px solid color-mix(in srgb, var(--mist-accent) 24%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, var(--mist-accent) 12%, transparent);
  color: var(--mist-accent);
}

.demo-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(260px, 1fr);
  gap: 14px;
  align-items: start;
}

.api-tag {
  padding: 3px 7px;
  border-radius: 6px;
  color: var(--mist-muted);
  background: var(--mist-soft);
  white-space: nowrap;
  font-size: 11px;
}

.demo-table {
  margin-top: 15px;
}

.demo-name {
  font-weight: 620;
}

.demo-foot,
.demo-feedback {
  color: var(--mist-muted);
  font-size: 12px;
  margin: 12px 0 0;
  line-height: 1.6;
}

.demo-feedback:empty {
  display: none;
}

.demo-foot code {
  color: var(--mist-text);
  border-radius: 4px;
  padding: 2px 4px;
  background: var(--mist-soft);
}

.panel-setup h2 {
  @include mixins.centered-row(7px);

  svg {
    color: var(--mist-accent);
  }
}

.setup-form {
  margin-top: 15px;

  :deep(.ant-form-item) {
    margin-bottom: 13px;
  }
}

.setup-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.drawer-intro {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 18px;

  h2 {
    margin: 0;
    font-size: 18px;
  }

  p {
    margin: 3px 0 0;
    font-size: 13px;
  }
}

@media (max-width: bp.$components-stack-max) {
  .demo-grid {
    grid-template-columns: 1fr;
  }
}
</style>
