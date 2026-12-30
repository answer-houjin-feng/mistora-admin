<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { linePath, type MetricKey, type TrendPoint } from './metrics'
import { describeDelta, formatTick, formatTrend, metricMeta, peakIndex, trendAriaLabel, trendScale } from './insights'

const props = defineProps<{
  points: readonly TrendPoint[]
  metric: MetricKey
  segmentDays: number
  fact: { label: string; value: string; note: string }
}>()
const uid = useId()
const height = 160
const width = 800
const active = ref<number | null>(null)
const focused = ref(false)

const meta = computed(() => metricMeta[props.metric])
const scale = computed(() => trendScale(props.metric, props.points))
const ticks = computed(() => scale.value.ticks)
const ratio = (index: number) => index / Math.max(1, props.points.length - 1)
const x = (index: number) => ratio(index) * width
const y = (value: number) => height - value / scale.value.top * height
const place = (index: number, value: number) => ({ left: `${ratio(index) * 100}%`, top: `${y(value) / height * 100}%` })
const format = (value: number) => formatTrend(props.metric, value)

const currentLine = computed(() => linePath(props.points.map((point, index) => ({ x: x(index), y: y(point.current) }))))
const previousLine = computed(() => linePath(props.points.map((point, index) => ({ x: x(index), y: y(point.previous) }))))
const area = computed(() => `${currentLine.value} L${width},${height} L0,${height} Z`)
const crest = computed(() => y(Math.max(0, ...props.points.map(point => point.current))))

const peak = computed(() => peakIndex(props.points))
const latest = computed(() => props.points.length - 1)
const peakPoint = computed(() => props.points[peak.value])
const latestPoint = computed(() => props.points[latest.value])

const activePoint = computed(() => active.value === null ? undefined : props.points[active.value])
const activePercent = computed(() => ratio(active.value ?? 0) * 100)
const activeDelta = computed(() => activePoint.value ? describeDelta(props.metric, activePoint.value.current, activePoint.value.previous) : undefined)
const axisLabels = computed(() => {
  const total = props.points.length
  const pick = (limit: number) => {
    const slots = Math.min(total, limit)
    return new Set(Array.from({ length: slots }, (_, index) => Math.round(index * (total - 1) / Math.max(1, slots - 1))))
  }
  // 刻度均匀分布并保留首尾；全部数据点都可在提示中查看。
  const wide = pick(total > 10 ? 8 : 10)
  const compact = pick(total > 7 ? 5 : 7)
  const narrow = pick(4)
  return props.points.map((point, index) => ({
    text: point.label,
    position: `${ratio(index) * 100}%`,
    dense: !wide.has(index),
    thinned: !compact.has(index),
    sparse: !narrow.has(index),
  }))
})

watch(() => props.points, () => { active.value = focused.value ? 0 : null })

function onMove(event: PointerEvent) {
  if (!(event.currentTarget instanceof HTMLElement)) return
  const bounds = event.currentTarget.getBoundingClientRect()
  if (!bounds.width) return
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
  if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    active.value = event.key === 'Home' ? 0 : props.points.length - 1
    return
  }
  const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
  if (!direction) return
  event.preventDefault()
  active.value = ((active.value ?? 0) + direction + props.points.length) % props.points.length
}
</script>

<template>
  <div class="dashboard-trend">
    <ul class="dashboard-trend-key" :aria-label="`${meta.chart}图例`">
      <li><i aria-hidden="true" />本期{{ meta.short }}</li>
      <li><i aria-hidden="true" />上期{{ meta.short }}</li>
    </ul>
    <div class="dashboard-plot">
      <div class="dashboard-plot-ticks" aria-hidden="true"><span v-for="tick in ticks" :key="tick">{{ formatTick(metric, tick, scale.top) }}</span></div>
      <div
        class="dashboard-plot-surface"
        role="group"
        tabindex="0"
        :aria-label="trendAriaLabel(metric, segmentDays)"
        :aria-describedby="`${uid}-summary`"
        @pointermove="onMove"
        @pointerdown="onMove"
        @pointerleave="!focused && (active = null)"
        @focus="onFocus"
        @blur="onBlur"
        @keydown="onKeys"
      >
        <svg :key="`${metric}-${segmentDays}`" class="dashboard-trend-svg" :viewBox="`0 0 ${width} ${height}`" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient :id="`${uid}-current`" gradientUnits="userSpaceOnUse" x1="0" x2="0" :y1="crest" :y2="height">
              <stop class="trend-stop-a" stop-opacity=".3" />
              <stop offset=".45" class="trend-stop-b" stop-opacity=".14" />
              <stop offset="1" class="trend-stop-b" stop-opacity="0" />
            </linearGradient>
            <linearGradient :id="`${uid}-sheen`" gradientUnits="userSpaceOnUse" x1="0" x2="0" :y1="crest" :y2="Math.min(height, crest + 70)">
              <stop class="trend-stop-a" stop-opacity=".2" />
              <stop offset="1" class="trend-stop-a" stop-opacity="0" />
            </linearGradient>
            <linearGradient :id="`${uid}-stroke`" gradientUnits="userSpaceOnUse" x1="0" :x2="width" y1="0" y2="0">
              <stop class="trend-stop-a" />
              <stop offset="1" class="trend-stop-b" />
            </linearGradient>
          </defs>
          <line v-for="(tick, index) in ticks" :key="tick" x1="0" :x2="width" :y1="index * height / 4" :y2="index * height / 4" class="dashboard-plot-grid" vector-effect="non-scaling-stroke" />
          <path :d="area" :fill="`url(#${uid}-current)`" />
          <path :d="area" :fill="`url(#${uid}-sheen)`" />
          <path :d="currentLine" class="dashboard-series-glow" vector-effect="non-scaling-stroke" />
          <path :d="previousLine" class="dashboard-series is-previous" vector-effect="non-scaling-stroke" />
          <path :d="currentLine" class="dashboard-series" :stroke="`url(#${uid}-stroke)`" vector-effect="non-scaling-stroke" />
        </svg>
        <template v-if="!activePoint">
          <span v-if="peakPoint" class="dashboard-plot-mark is-peak" :style="place(peak, peakPoint.current)" aria-hidden="true" />
          <span v-if="latestPoint && latest !== peak" class="dashboard-plot-mark is-latest" :style="place(latest, latestPoint.current)" aria-hidden="true" />
        </template>
        <template v-if="activePoint && active !== null">
          <span class="dashboard-plot-guide" :style="{ left: `${activePercent}%` }" aria-hidden="true" />
          <span class="dashboard-plot-dot is-previous" :style="place(active, activePoint.previous)" aria-hidden="true" />
          <span class="dashboard-plot-dot" :style="place(active, activePoint.current)" aria-hidden="true" />
          <div class="dashboard-chart-tooltip" :class="{ 'is-left': activePercent > 50 }" :style="{ '--active-point': `${activePercent}%` }" :aria-live="focused ? 'polite' : 'off'">
            <strong>{{ meta.short }}<em>{{ activePoint.dateLabel }}</em></strong>
            <span><i />本期<b>{{ format(activePoint.current) }}</b></span>
            <span><i />上期<small>{{ activePoint.previousLabel }}</small><b>{{ format(activePoint.previous) }}</b></span>
            <p v-if="activeDelta">较上期<b :class="`is-${activeDelta.tone}`">{{ activeDelta.text }}</b></p>
          </div>
        </template>
      </div>
      <div class="dashboard-plot-labels" aria-hidden="true">
        <span v-for="label in axisLabels" :key="label.text" :class="{ 'is-dense': label.dense, 'is-thinned': label.thinned, 'is-sparse': label.sparse }" :style="{ left: label.position }">{{ label.text }}</span>
      </div>
    </div>
    <dl :id="`${uid}-summary`" class="dashboard-trend-summary">
      <div class="is-peak">
        <dt><i aria-hidden="true" />峰值<span v-if="peakPoint">{{ peakPoint.dateLabel }}</span></dt>
        <dd>{{ peakPoint ? format(peakPoint.current) : '—' }}</dd>
      </div>
      <div class="is-latest" :class="{ 'is-same': latest === peak }">
        <dt><i aria-hidden="true" />{{ segmentDays > 1 ? '最近一段' : '最近一日' }}<span v-if="latestPoint">{{ latestPoint.dateLabel }}</span></dt>
        <dd>{{ latestPoint ? format(latestPoint.current) : '—' }}</dd>
      </div>
      <div class="is-fact">
        <dt>{{ fact.label }}</dt>
        <dd>{{ fact.value }}<small>{{ fact.note }}</small></dd>
      </div>
    </dl>
  </div>
</template>
