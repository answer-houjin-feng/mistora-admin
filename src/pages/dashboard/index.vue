<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { GlassCard } from '@mistora/ui'
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, Download, Minus, ShoppingBag, Target, UsersRound, Wallet, X } from '@lucide/vue'
import { useNoticeStore } from '@/stores/notices'
import { useOrdersStore, type Order } from '@/stores/orders'
import { useSessionStore } from '@/stores/session'
import { exportOrders } from '@/utils/export'
import { integer, linePath, makeReport, metricKeys, money, ranges, recentOrders as pickRecent, shortDate, type MetricKey, type ReportRange } from './metrics'
import { buildInsight, businessFact, describeDelta, fitSize, formatMetric, metricMeta, trendScope } from './insights'
import MistRidge from './MistRidge.vue'
import TrendChart from './TrendChart.vue'
import './dashboard.scss'

const orders = useOrdersStore()
const notices = useNoticeStore()
const session = useSessionStore()
const range = ref<ReportRange>(ranges[0])
const anchor = new Date()
const rangeOpen = ref(false)
const rangeButton = ref<HTMLButtonElement>()
const channelLegend = ref<HTMLElement>()
const activeChannel = ref<string | null>(null)
const activeMetric = ref<MetricKey>('revenue')
const exportMessage = ref('')
let messageTimeout: ReturnType<typeof setTimeout> | undefined

const kpiIcons = { revenue: Wallet, orders: ShoppingBag, customers: UsersRound, conversion: Target }
const deltaIcons = { up: ArrowUpRight, down: ArrowDownRight, flat: Minus, none: Minus }

const statusTones: Record<Order['status'], string> = { 已完成: 'success', 处理中: 'processing', 待支付: 'waiting', 已取消: 'cancelled' }
const report = computed(() => makeReport(range.value, anchor, orders.rows, orders.visits))
const dateLabel = computed(() => `${shortDate.format(report.value.start)} – ${shortDate.format(anchor)}`)
const insight = computed(() => buildInsight(report.value, range.value))
const canViewOrders = computed(() => session.can('orders:read'))
const canExport = computed(() => session.can('orders:export'))
const exportScope = computed(() => `导出${range.value.title}全部渠道的 ${integer.format(report.value.summary.orders)} 笔订单`)

const cards = computed(() => metricKeys.map(key => {
  const { summary, previousSummary, trends } = report.value
  const { name, tone, chart } = metricMeta[key]
  const series = trends[key].map(point => point.current)
  const min = Math.min(...series)
  const spread = Math.max(...series) - min
  const coords = series.map((value, i) => ({
    x: 3 + i / Math.max(1, series.length - 1) * 94,
    y: spread ? 30 - (value - min) / spread * 24 : 18,
  }))
  const end = coords[coords.length - 1]
  const text = formatMetric(key, summary[key])
  const change = describeDelta(key, summary[key], previousSummary[key])
  const comparison = change.tone === 'none' ? '上期为 0，无法计算变化率' : `较上期 ${change.text}`
  return {
    key, name, tone, text, change,
    icon: kpiIcons[key],
    lead: key === 'revenue',
    path: linePath(coords),
    end: `M${end.x},${end.y}h0`,
    fit: fitSize(text),
    label: `${name} ${text}，${comparison}，查看${chart}`,
  }
}))

const trendMeta = computed(() => metricMeta[activeMetric.value])
const trendFact = computed(() => businessFact(activeMetric.value, report.value))

function onCardKey(event: KeyboardEvent, key: MetricKey) {
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  activeMetric.value = key
}

const circleLength = 2 * Math.PI * 52
const arcs = computed(() => {
  let offset = 0
  return report.value.channels.map(item => {
    const length = item.share / 100 * circleLength
    const arc = { ...item, offset, length }
    offset += length
    return arc
  })
})
const selectedChannel = computed(() => arcs.value.find(channel => channel.label === activeChannel.value))
const recentOrders = computed(() => pickRecent(report.value.orders, selectedChannel.value?.label ?? null))

watch(selectedChannel, channel => { if (!channel) activeChannel.value = null })

function clearChannel() {
  const index = arcs.value.findIndex(channel => channel.label === activeChannel.value)
  activeChannel.value = null
  void nextTick(() => channelLegend.value?.querySelectorAll('button')[index]?.focus())
}

function setRange(next: ReportRange) {
  range.value = next
  rangeOpen.value = false
  rangeButton.value?.focus()
}

function dismissRange(event: PointerEvent) {
  if (event.target instanceof Element && !event.target.closest('.dashboard-range')) rangeOpen.value = false
}

function exportReport() {
  if (!session.can('orders:export')) return
  clearTimeout(messageTimeout)
  try {
    // 导出范围只取决于统计周期，不受渠道筛选影响。
    const rows = report.value.orders
    if (!rows.length) {
      exportMessage.value = '所选日期内没有可导出的订单'
    } else {
      exportOrders(rows)
      const scope = selectedChannel.value ? `${range.value.title}全部渠道的 ` : ' '
      notices.push({ title: '订单已导出', description: `已导出${scope}${rows.length} 笔订单`, path: '/' })
      exportMessage.value = ''
      return
    }
  } catch {
    exportMessage.value = '订单导出失败，请重试'
  }
  messageTimeout = setTimeout(() => { exportMessage.value = '' }, 3200)
}

function shortTime(timestamp: string) {
  return `${timestamp.slice(5, 10).replace('-', '/')} ${timestamp.slice(11, 16)}`
}

onMounted(() => window.addEventListener('pointerdown', dismissRange))
onUnmounted(() => {
  window.removeEventListener('pointerdown', dismissRange)
  clearTimeout(messageTimeout)
})
</script>

<template>
  <div class="dashboard">
    <section class="dashboard-heading" aria-labelledby="dashboard-title">
      <div class="dashboard-heading-text">
        <h1 id="dashboard-title">经营概览</h1>
        <p class="dashboard-insight" aria-live="polite">{{ insight }}</p>
      </div>
      <div class="dashboard-actions">
        <div class="dashboard-range" @keydown.esc.stop="rangeOpen = false; rangeButton?.focus()">
          <button
            ref="rangeButton"
            type="button"
            class="dashboard-action"
            aria-controls="dashboard-ranges"
            :aria-expanded="rangeOpen"
            @click="rangeOpen = !rangeOpen"
          >
            <CalendarDays /><span>{{ range.title }}</span><span class="dashboard-action-date">{{ dateLabel }}</span><ChevronDown class="dashboard-chevron" />
          </button>
          <Transition name="mistora-pop">
            <div v-if="rangeOpen" id="dashboard-ranges" class="dashboard-ranges">
              <span>统计时间</span>
              <button v-for="option in ranges" :key="option.days" type="button" :aria-pressed="range.days === option.days" @click="setRange(option)">
                <span>{{ option.title }}</span><Check v-if="range.days === option.days" />
              </button>
            </div>
          </Transition>
        </div>
        <button v-if="canExport" type="button" class="dashboard-action is-primary" :title="exportScope" aria-describedby="dashboard-export-scope" @click="exportReport"><Download />导出订单</button>
        <span v-if="canExport" id="dashboard-export-scope" hidden>{{ exportScope }}</span>
      </div>
    </section>

    <section class="dashboard-kpis" aria-label="关键经营指标">
      <GlassCard
        v-for="card in cards"
        :key="card.key"
        class="dashboard-card dashboard-kpi"
        :class="[`is-${card.tone}`, { 'is-lead': card.lead, 'is-selected': activeMetric === card.key }]"
        role="button"
        tabindex="0"
        :aria-pressed="activeMetric === card.key"
        aria-controls="dashboard-trend-panel"
        :aria-label="card.label"
        @click="activeMetric = card.key"
        @keydown="onCardKey($event, card.key)"
      >
        <MistRidge v-if="card.lead" />
        <div class="dashboard-kpi-heading">
          <span class="dashboard-kpi-icon"><component :is="card.icon" aria-hidden="true" /></span><h2>{{ card.name }}</h2>
          <span class="dashboard-kpi-check" aria-hidden="true"><Check /></span>
        </div>
        <div class="dashboard-kpi-value" :style="{ '--kpi-fit': card.fit }">{{ card.text }}</div>
        <div class="dashboard-kpi-body">
          <div class="dashboard-kpi-foot">
            <span class="dashboard-delta" :class="{ 'is-negative': card.change.tone === 'down', 'is-flat': card.change.tone === 'flat' || card.change.tone === 'none' }"><component :is="deltaIcons[card.change.tone]" aria-hidden="true" />{{ card.change.text }}</span>
            <span v-if="card.change.tone !== 'none'" class="dashboard-kpi-compare">较上期</span>
          </div>
          <svg class="dashboard-spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient :id="`mistora-spark-${card.key}`" x2="0" y2="1"><stop class="dashboard-spark-stop" stop-opacity=".24" /><stop offset="1" class="dashboard-spark-stop" stop-opacity="0" /></linearGradient></defs>
            <path :d="`${card.path} L97,36 L3,36 Z`" :fill="`url(#mistora-spark-${card.key})`" />
            <path v-if="card.lead" :d="card.path" class="dashboard-spark-halo" vector-effect="non-scaling-stroke" />
            <path :d="card.path" class="dashboard-spark-line" vector-effect="non-scaling-stroke" />
            <path :d="card.end" class="dashboard-spark-end" vector-effect="non-scaling-stroke" />
          </svg>
        </div>
      </GlassCard>
    </section>

    <section class="dashboard-charts" aria-label="经营分析">
      <GlassCard id="dashboard-trend-panel" class="dashboard-card dashboard-chart-card dashboard-trend-card" :class="`is-${trendMeta.tone}`" role="region" aria-labelledby="dashboard-trend-title">
        <div class="dashboard-panel-heading">
          <div><h2 id="dashboard-trend-title">{{ trendMeta.chart }}</h2><p class="dashboard-trend-scope">{{ trendScope(activeMetric, range.segmentDays) }}</p></div>
        </div>
        <TrendChart :points="report.trends[activeMetric]" :metric="activeMetric" :segment-days="range.segmentDays" :fact="trendFact" />
      </GlassCard>
      <GlassCard class="dashboard-card dashboard-chart-card dashboard-channels">
        <div class="dashboard-panel-heading"><div><h2>订单渠道</h2><p>{{ selectedChannel ? `已选${selectedChannel.label}，占 ${selectedChannel.share.toFixed(1)}%` : '按订单量占比，点选可筛选最近订单' }}</p></div></div>
        <div class="dashboard-channel-content">
          <div class="dashboard-donut" aria-hidden="true">
            <svg viewBox="0 0 128 128">
              <circle cx="64" cy="64" r="52" fill="none" stroke="var(--ms-line)" stroke-width="12" />
              <circle
                v-for="arc in arcs"
                :key="arc.label"
                cx="64" cy="64" r="52"
                fill="none"
                :stroke="arc.color"
                stroke-width="12"
                stroke-linecap="round"
                :stroke-dasharray="`${Math.max(0, arc.length - 15)} ${circleLength}`"
                :stroke-dashoffset="-arc.offset - 7"
                transform="rotate(-90 64 64)"
                :class="{ 'is-dimmed': selectedChannel && selectedChannel.label !== arc.label }"
              />
            </svg>
            <div class="dashboard-donut-center"><strong>{{ integer.format(selectedChannel?.orders ?? report.summary.orders) }}</strong><span>{{ selectedChannel?.label ?? '订单总量' }}</span></div>
          </div>
          <div ref="channelLegend" class="dashboard-channel-legend">
            <button
              v-for="arc in arcs"
              :key="arc.label"
              type="button"
              :aria-pressed="activeChannel === arc.label"
              aria-controls="dashboard-recent-orders"
              :aria-label="`${arc.label} ${arc.share.toFixed(1)}%，${arc.orders} 笔订单`"
              @click="activeChannel = activeChannel === arc.label ? null : arc.label"
            ><i :style="{ background: arc.color }" /><span>{{ arc.label }}</span><strong>{{ arc.share.toFixed(1) }}%</strong></button>
          </div>
        </div>
        <p class="dashboard-channel-foot">{{ arcs.length ? `全渠道合计 ${integer.format(report.summary.orders)} 笔` : '所选日期内暂无渠道数据' }}</p>
      </GlassCard>
    </section>

    <GlassCard id="dashboard-recent-orders" class="dashboard-card dashboard-orders">
      <div class="dashboard-panel-heading dashboard-orders-heading">
        <div>
          <h2>最近订单</h2>
          <p>{{ selectedChannel ? `仅显示${selectedChannel.label}的最新 ${recentOrders.length} 笔` : recentOrders.length ? `${range.title}最新 ${recentOrders.length} 笔，共 ${integer.format(report.summary.orders)} 笔` : `${range.title}的最新交易` }}</p>
        </div>
        <RouterLink v-if="canViewOrders" to="/orders" class="dashboard-view-all" :title="selectedChannel ? '前往订单管理，查看全部渠道的订单' : undefined">{{ selectedChannel ? '查看全部渠道订单' : '查看全部' }}<ArrowRight /></RouterLink>
      </div>
      <div v-if="selectedChannel" class="dashboard-filter">
        <span class="dashboard-filter-chip"><i :style="{ background: selectedChannel.color }" aria-hidden="true" />已筛选渠道：<strong>{{ selectedChannel.label }}</strong></span>
        <span class="dashboard-filter-note">该渠道共 {{ integer.format(selectedChannel.orders) }} 笔，筛选仅作用于本列表<template v-if="canExport">；导出仍包含{{ range.title }}全部 {{ integer.format(report.summary.orders) }} 笔</template></span>
        <button type="button" class="dashboard-filter-clear" @click="clearChannel"><X aria-hidden="true" />清除筛选</button>
      </div>
      <div v-if="recentOrders.length" class="dashboard-table-scroll" tabindex="0" role="region" aria-label="最近订单列表">
        <table class="dashboard-table">
          <thead><tr><th>订单编号</th><th>客户</th><th>商品</th><th>金额</th><th>订单状态</th><th>下单时间</th><th v-if="canViewOrders"><span class="dashboard-sr-only">查看详情</span></th></tr></thead>
          <tbody>
            <tr v-for="(row, index) in recentOrders" :key="row.id">
              <td><RouterLink v-if="canViewOrders" :to="{ path: '/orders', query: { id: row.id } }" class="dashboard-order-id">#{{ row.id }}</RouterLink><span v-else>#{{ row.id }}</span></td>
              <td><span class="dashboard-customer"><i :class="`is-${index % 4}`" aria-hidden="true">{{ row.customer.slice(0, 1) }}</i>{{ row.customer }}</span></td>
              <td>{{ row.product }}</td>
              <td class="dashboard-order-amount">{{ money.format(row.amount) }}</td>
              <td><span class="dashboard-order-status" :class="`is-${statusTones[row.status]}`"><i />{{ row.status }}</span></td>
              <td class="dashboard-order-time">{{ shortTime(row.createdAt) }}</td>
              <td v-if="canViewOrders"><RouterLink :to="{ path: '/orders', query: { id: row.id } }" class="dashboard-order-link" :aria-label="`查看订单 ${row.id}`" title="查看订单详情"><ArrowUpRight /></RouterLink></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="dashboard-order-empty">{{ selectedChannel ? `所选日期内暂无${selectedChannel.label}订单` : '所选日期内暂无订单' }}</div>
    </GlassCard>
    <Transition name="mistora-pop"><div v-if="exportMessage" class="dashboard-toast" role="status">{{ exportMessage }}</div></Transition>
  </div>
</template>
