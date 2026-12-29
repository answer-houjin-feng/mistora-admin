<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { integer, linePath } from './metrics'

const props = defineProps<{ points: readonly { label: string; dateLabel: string; current: number; previous: number }[] }>()
const uid = useId()
const height = 160
const width = 800
const active = ref<number | null>(null)
const focused = ref(false)

const top = computed(() => Math.max(40000, Math.ceil(Math.max(...props.points.map(point => Math.max(point.current, point.previous))) / 20000) * 20000))
const ticks = computed(() => [top.value, top.value * .75, top.value * .5, top.value * .25, 0])
const x = (index: number) => index / Math.max(1, props.points.length - 1) * width
const y = (value: number) => height - value / top.value * height
const currentLine = computed(() => linePath(props.points.map((point, index) => ({ x: x(index), y: y(point.current) }))))
const previousLine = computed(() => linePath(props.points.map((point, index) => ({ x: x(index), y: y(point.previous) }))))
const activePoint = computed(() => active.value === null ? undefined : props.points[active.value])
const activePercent = computed(() => (active.value ?? 0) / Math.max(1, props.points.length - 1) * 100)
const axisLabels = computed(() => {
  const total = props.points.length
  const pick = (limit: number) => {
    const slots = Math.min(total, limit)
    return new Set(Array.from({ length: slots }, (_, index) => Math.round(index * (total - 1) / Math.max(1, slots - 1))))
  }
  // Space labels evenly and keep both endpoints; all points remain available in the tooltip.
  const compact = pick(total > 7 && total < 12 ? 5 : 7)
  const narrow = pick(4)
  return props.points.map((point, index) => ({
    text: point.label,
    position: `${x(index) / width * 100}%`,
    thinned: !compact.has(index),
    sparse: !narrow.has(index),
  }))
})

watch(() => props.points, () => { active.value = focused.value ? 0 : null })

function onMove(event: PointerEvent) {
  if (!(event.currentTarget instanceof HTMLElement)) return
  const bounds = event.currentTarget.getBoundingClientRect()
  active.value = Math.max(0, Math.min(props.points.length - 1, Math.round((event.clientX - bounds.left) / bounds.width * (props.points.length - 1))))
}

function onFocus() {
  focused.value = true
  active.value ??= 0
}

function onBlur() {
  focused.value = false
  active.value = null
}

function onKeys(event: KeyboardEvent) {
  if (event.key === 'Escape') { active.value = null; return }
  const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
  if (!direction) return
  event.preventDefault()
  active.value = ((active.value ?? 0) + direction + props.points.length) % props.points.length
}
</script>

<template>
  <div class="dashboard-trend">
    <div class="dashboard-trend-key" aria-hidden="true"><span><i />本期</span><span><i />上期</span></div>
    <div class="dashboard-plot">
      <div class="dashboard-plot-ticks" aria-hidden="true"><span v-for="tick in ticks" :key="tick">{{ tick ? `${tick / 10000}万` : '0' }}</span></div>
      <div
        class="dashboard-plot-surface"
        role="group"
        tabindex="0"
        aria-label="成交趋势图，使用左右方向键浏览数据"
        @pointermove="onMove"
        @pointerleave="!focused && (active = null)"
        @focus="onFocus"
        @blur="onBlur"
        @keydown="onKeys"
      >
        <svg class="dashboard-trend-svg" :viewBox="`0 0 ${width} ${height}`" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient :id="`${uid}-current`" x2="0" y2="1"><stop stop-color="var(--dash-chart-blue)" stop-opacity=".23" /><stop offset="1" stop-color="var(--dash-chart-blue)" stop-opacity=".012" /></linearGradient>
            <linearGradient :id="`${uid}-prior`" x2="0" y2="1"><stop stop-color="var(--dash-chart-violet)" stop-opacity=".145" /><stop offset="1" stop-color="var(--dash-chart-violet)" stop-opacity=".025" /></linearGradient>
          </defs>
          <line v-for="(tick, index) in ticks" :key="tick" x1="0" :x2="width" :y1="index * height / 4" :y2="index * height / 4" class="dashboard-plot-grid" vector-effect="non-scaling-stroke" />
          <path :d="`${previousLine} L${width},${height} L0,${height} Z`" :fill="`url(#${uid}-prior)`" />
          <path :d="`${currentLine} L${width},${height} L0,${height} Z`" :fill="`url(#${uid}-current)`" />
          <path :d="previousLine" class="dashboard-series is-previous" vector-effect="non-scaling-stroke" />
          <path :d="currentLine" class="dashboard-series" vector-effect="non-scaling-stroke" />
        </svg>
        <template v-if="activePoint">
          <span class="dashboard-plot-guide" :style="{ left: `${activePercent}%` }" aria-hidden="true" />
          <span class="dashboard-plot-dot" :style="{ left: `${activePercent}%`, top: `${y(activePoint.current) / height * 100}%` }" aria-hidden="true" />
          <span class="dashboard-plot-dot is-previous" :style="{ left: `${activePercent}%`, top: `${y(activePoint.previous) / height * 100}%` }" aria-hidden="true" />
          <div class="dashboard-chart-tooltip" :class="{ 'is-left': activePercent > 60 }" :style="{ '--active-point': `${activePercent}%` }" :aria-live="focused ? 'polite' : 'off'">
            <strong>{{ activePoint.dateLabel }}</strong>
            <span><i />本期<b>¥{{ integer.format(activePoint.current) }}</b></span>
            <span><i />上期<b>¥{{ integer.format(activePoint.previous) }}</b></span>
          </div>
        </template>
      </div>
      <div class="dashboard-plot-labels" aria-hidden="true">
        <span v-for="label in axisLabels" :key="label.text" :class="{ 'is-thinned': label.thinned, 'is-sparse': label.sparse }" :style="{ left: label.position }">{{ label.text }}</span>
      </div>
    </div>
  </div>
</template>
