<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Activity, Columns3, Database, Play, Search, Square, Zap } from '@lucide/vue'
import { Button as AButton, Input as AInput, Select as ASelect } from 'ant-design-vue'
import { GlassCard, VirtualTable } from '@mistora/ui'
import { aggregateCents, type ComputeMode } from '@/compute'
import { debounce } from '@/utils/timing'
import PageHeading from '../shared/PageHeading.vue'
import StatusBadge from '../shared/StatusBadge.vue'
import { formatYuan } from '../shared/status'
import { SAMPLE_SIZE, sampleCents, sampleRows, sampleSegments } from './sample'

const TABLE_HEIGHT = 416
const ROW_HEIGHT = 48
const ENGINES: { mode: ComputeMode; label: string; description: string }[] = [
  { mode: 'js', label: 'JavaScript', description: '在主线程直接计算' },
  { mode: 'worker', label: 'Worker', description: '在独立线程计算' },
  { mode: 'wasm', label: 'WebAssembly', description: '使用 WASM 模块计算' },
]
const engineLabel = Object.fromEntries(ENGINES.map(engine => [engine.mode, engine.label]))
type Result = Awaited<ReturnType<typeof aggregateCents>>
type EngineRun =
  | { state: 'running' | 'cancelled' }
  | { state: 'done'; result: Result }
  | { state: 'error'; reason: string }

const keyword = ref('')
const appliedKeyword = ref('')
const segment = ref<string>()
const FILTER_DELAY = 200
const applyKeyword = debounce((value: string) => {
  appliedKeyword.value = value
}, FILTER_DELAY)
watch(keyword, applyKeyword)
const segmentOptions = sampleSegments.map(value => ({ value, label: value }))
const tableHost = ref<HTMLElement>()
const renderedCount = ref(0)
const readingRows = ref(false)
const running = ref(false)
const runs = ref<Partial<Record<ComputeMode, EngineRun>>>({})
const announcement = ref('')
let controller: AbortController | undefined
let observer: MutationObserver | undefined
const countFormat = new Intl.NumberFormat('zh-CN')
const msFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })

const rows = computed(() => {
  const query = appliedKeyword.value.trim().toLowerCase()
  if (!query && !segment.value) return sampleRows
  return sampleRows.filter(row =>
    (!segment.value || row.segment === segment.value) &&
    (!query || [row.id, row.name, row.region].some(item => item.toLowerCase().includes(query))),
  )
})
const columns = [
  { title: '记录编号', dataIndex: 'id', width: 140 },
  { title: '样本名称', dataIndex: 'name' },
  { title: '级别', dataIndex: 'segment', width: 105 },
  { title: '区域', dataIndex: 'region', width: 90 },
  { title: '金额', dataIndex: 'cents', width: 125, align: 'right' as const },
]
const longestTime = computed(() => Math.max(0, ...Object.values(runs.value).map(run =>
  run?.state === 'done' ? run.result.elapsedMs : 0,
)))

function readDOMRows() {
  if (!tableHost.value) return
  renderedCount.value = tableHost.value.querySelectorAll('[data-virtual-row]').length
  readingRows.value = true
}

onMounted(() => {
  if (!tableHost.value) return
  readDOMRows()
  observer = new MutationObserver(readDOMRows)
  observer.observe(tableHost.value, { childList: true, subtree: true })
})

onBeforeUnmount(() => {
  applyKeyword.cancel()
  observer?.disconnect()
  controller?.abort()
  controller = undefined
})

async function runBenchmarks(modes: ComputeMode[]) {
  if (controller) return
  const task = new AbortController()
  controller = task
  running.value = true
  announcement.value = '正在计算金额合计。'
  if (modes.length > 1) runs.value = {}
  const active = () => controller === task && !task.signal.aborted
  for (const mode of modes) {
    if (!active()) break
    runs.value[mode] = { state: 'running' }
    try {
      const result = await aggregateCents(sampleCents, mode, task.signal)
      if (active()) runs.value[mode] = { state: 'done', result }
    } catch (error) {
      if (active()) {
        runs.value[mode] = { state: 'error', reason: error instanceof Error ? error.message : '计算没有完成，请重试。' }
      }
    }
  }
  if (active()) {
    controller = undefined
    running.value = false
    announcement.value = '本轮计算已结束。'
  }
}

function cancelBenchmarks() {
  if (!controller) return
  const task = controller
  controller = undefined
  task.abort()
  for (const { mode } of ENGINES) {
    if (runs.value[mode]?.state === 'running') runs.value[mode] = { state: 'cancelled' }
  }
  running.value = false
  announcement.value = '本轮计算已取消。'
}

function resultFor(mode: ComputeMode) {
  const run = runs.value[mode]
  return run?.state === 'done' ? run.result : undefined
}

function engineNote(mode: ComputeMode) {
  const run = runs.value[mode]
  if (!run) return '尚未运行'
  if (run.state === 'running') return '计算中…'
  if (run.state === 'cancelled') return '已取消'
  if (run.state === 'error') return `计算失败：${run.reason}`
  if (run.state === 'done') {
    const { fallback, engine, total } = run.result
    if (fallback || engine !== mode) return `实际使用 ${engineLabel[engine]}：${fallback || '所选引擎不可用'}`
    return `合计 ${formatYuan(total / 100)}`
  }
  return ''
}
</script>

<template>
  <section class="workspace-page">
    <PageHeading section="工具与实验" title="性能实验室" description="滚动十万行交易样本，并比较三种方式计算金额合计的耗时。" />

    <GlassCard class="panel panel-pad table-panel">
      <div class="panel-header">
        <div><h2>虚拟列表</h2><p>滚动时只渲染可见区域及其附近的行，每行 {{ ROW_HEIGHT }} px。</p></div>
        <div class="readouts">
          <span><Database :size="14" />数据 {{ countFormat.format(SAMPLE_SIZE) }} 行</span>
          <span class="active-readout"><Columns3 :size="14" />DOM 实际 {{ readingRows ? countFormat.format(renderedCount) : '—' }} 行</span>
        </div>
      </div>
      <div class="table-controls">
        <a-input v-model:value="keyword" aria-label="搜索样本" placeholder="搜索编号、名称或区域" allow-clear>
          <template #prefix><Search :size="15" /></template>
        </a-input>
        <a-select v-model:value="segment" aria-label="筛选样本级别" :options="segmentOptions" placeholder="全部级别" allow-clear />
        <span class="match-count">匹配 {{ countFormat.format(rows.length) }} 行</span>
      </div>
      <div ref="tableHost" class="virtual-host">
        <VirtualTable :key="`${segment ?? ''}:${appliedKeyword}`" :columns="columns" :data-source="rows" row-key="id" :height="TABLE_HEIGHT" :row-height="ROW_HEIGHT">
          <template #bodyCell="{ column, text }">
            <span v-if="column.dataIndex === 'id'" class="sample-id">{{ text }}</span>
            <StatusBadge v-else-if="column.dataIndex === 'segment'" :tone="text === '企业' ? 'blue' : text === '进阶' ? 'green' : 'neutral'">{{ text }}</StatusBadge>
            <span v-else-if="column.dataIndex === 'cents'" class="numeric">{{ formatYuan(Number(text) / 100) }}</span>
            <span v-else>{{ text }}</span>
          </template>
        </VirtualTable>
      </div>
    </GlassCard>

    <GlassCard class="panel panel-pad compute-panel">
      <div class="panel-header">
        <div><h2><Zap :size="17" />计算引擎对比</h2><p>每种引擎都使用相同的 {{ countFormat.format(SAMPLE_SIZE) }} 条记录，不受上方筛选影响。</p></div>
        <div class="compute-actions">
          <a-button v-if="running" @click="cancelBenchmarks"><span class="button-icon"><Square />取消计算</span></a-button>
          <a-button v-else type="primary" @click="runBenchmarks(ENGINES.map(engine => engine.mode))"><span class="button-icon"><Play />运行全部</span></a-button>
        </div>
      </div>
      <p class="sr-only" aria-live="polite">{{ announcement }}</p>
      <div class="engines">
        <article v-for="engine in ENGINES" :key="engine.mode" class="engine">
          <div class="engine-top">
            <div><h3>{{ engine.label }}</h3><p>{{ engine.description }}</p></div>
            <a-button size="small" :disabled="running" :aria-label="`运行 ${engine.label}`" @click="runBenchmarks([engine.mode])"><span class="button-icon">运行</span></a-button>
          </div>
          <strong class="engine-time numeric">{{ resultFor(engine.mode) ? `${msFormat.format(resultFor(engine.mode)!.elapsedMs)} ms` : '—' }}</strong>
          <div class="engine-bar" aria-hidden="true"><i :style="{ width: `${longestTime > 0 ? ((resultFor(engine.mode)?.elapsedMs ?? 0) / longestTime) * 100 : 0}%` }"></i></div>
          <p class="engine-note" :class="{ warning: resultFor(engine.mode)?.fallback || runs[engine.mode]?.state === 'error' }"><Activity :size="13" />{{ engineNote(engine.mode) }}</p>
          <p v-if="resultFor(engine.mode) && (resultFor(engine.mode)?.fallback || resultFor(engine.mode)?.engine !== engine.mode)" class="engine-note fallback-total">
            合计 {{ formatYuan((resultFor(engine.mode)?.total ?? 0) / 100) }}
          </p>
        </article>
      </div>
    </GlassCard>
  </section>
</template>

<style scoped lang="scss" src="../shared/pages.scss"></style>
<style scoped lang="scss">
@use '../../styles/breakpoints' as bp;
@use '../../styles/mixins';

.table-panel {
  margin-bottom: 14px;
}

.readouts {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;

  span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: var(--mist-soft);
    border: 1px solid var(--mist-border);
    border-radius: 8px;
    padding: 4px 8px;
    color: var(--mist-muted);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  .active-readout {
    color: var(--mist-text);
    border-color: color-mix(in srgb, var(--mist-accent) 35%, var(--mist-border));
  }
}

.active-readout svg,
.compute-panel h2 svg {
  color: var(--mist-accent);
}

.table-controls {
  @include mixins.centered-row(8px);
  margin: 16px 0 12px;
  flex-wrap: wrap;

  :deep(.ant-input-affix-wrapper) {
    width: min(100%, 250px);
  }

  :deep(.ant-select) {
    min-width: 105px;
  }
}

.match-count {
  margin-left: auto;
  font-size: 12px;
  color: var(--mist-muted);
}

.virtual-host {
  min-width: 0;
  max-width: 100%;
}

.sample-id {
  font-weight: 620;
  font-variant-numeric: tabular-nums;
}

.compute-panel h2,
.compute-actions {
  @include mixins.centered-row(7px);
}

.engines {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 15px;
}

.engine {
  padding: 12px;
  border: 1px solid var(--mist-border);
  border-radius: 12px;
  background: var(--mist-soft);
  min-width: 0;
}

.engine-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 6px;
}

.engine h3 {
  font-size: 14px;
  letter-spacing: -.02em;
  margin: 0;
  color: var(--mist-text);
}

.engine p {
  margin: 4px 0 0;
  font-size: 11px;
  color: var(--mist-muted);
}

.engine-time {
  display: block;
  margin: 12px 0 7px;
  color: var(--mist-text);
  font-size: 23px;
  line-height: 1.15;
  font-weight: 680;
  letter-spacing: -.04em;
}

.engine-bar {
  height: 4px;
  border-radius: 4px;
  background: var(--mist-border);
  overflow: hidden;

  i {
    display: block;
    height: 100%;
    background: var(--mist-accent);
    transition: width .26s ease;
    border-radius: 4px;
  }
}

.engine .engine-note {
  margin-top: 9px;
  display: flex;
  align-items: flex-start;
  gap: 5px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.engine-note svg {
  flex: none;
  margin-top: 2px;
}

.engine-note.warning svg {
  color: #d9952f;
}

.engine .fallback-total {
  margin-top: 3px;
  padding-left: 18px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@media (max-width: bp.$lab-engines-max) {
  .engines {
    grid-template-columns: 1fr;
  }
}

@media (max-width: bp.$lab-search-max) {
  .table-controls :deep(.ant-input-affix-wrapper) {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .engine-bar i {
    transition: none;
  }
}
</style>
