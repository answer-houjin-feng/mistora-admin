<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { GlassCard } from '@mistora/ui'
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, Download, ShoppingBag, Target, UsersRound, Wallet } from '@lucide/vue'
import { useNoticeStore } from '@/stores/notices'
import { useOrdersStore, type Order } from '@/stores/orders'
import { useSessionStore } from '@/stores/session'
import { exportOrders } from '@/utils/export'
import { integer, linePath, makeReport, money, ranges, shortDate, type ReportRange } from './metrics'
import TrendChart from './TrendChart.vue'
import './dashboard.css'

const orders = useOrdersStore()
const notices = useNoticeStore()
const session = useSessionStore()
const range = ref<ReportRange>(ranges[0])
const anchor = new Date()
const rangeOpen = ref(false)
const rangeButton = ref<HTMLButtonElement>()
const activeChannel = ref<string | null>(null)
const exportMessage = ref('')
let messageTimeout: ReturnType<typeof setTimeout> | undefined

const kpiConfig = [
  { title: '成交金额', icon: Wallet, tone: 'blue', display: (value: number) => money.format(value) },
  { title: '订单总量', icon: ShoppingBag, tone: 'purple', display: (value: number) => integer.format(value) },
  { title: '下单客户', icon: UsersRound, tone: 'cyan', display: (value: number) => integer.format(value) },
  { title: '下单转化率', icon: Target, tone: 'pink', display: (value: number) => `${value.toFixed(2)}%` },
] as const

const statusTones: Record<Order['status'], string> = { 已完成: 'success', 处理中: 'processing', 待支付: 'waiting', 已取消: 'cancelled' }
const report = computed(() => makeReport(range.value, anchor, orders.rows, orders.visits))
const dateLabel = computed(() => `${shortDate.format(report.value.start)} – ${shortDate.format(anchor)}`)
const filteredOrders = computed(() => report.value.orders)
const recentOrders = computed(() => filteredOrders.value.slice(0, 5))
const canViewOrders = computed(() => session.can('orders:read'))
const dateFormatter = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })
const today = dateFormatter.format(anchor)

const cards = computed(() => report.value.metrics.flatMap((metric, index) => {
  const config = kpiConfig[index]
  if (!config) return []
  const min = Math.min(...metric.series)
  const spread = Math.max(.01, Math.max(...metric.series) - min)
  const path = linePath(metric.series.map((value, i) => ({ x: 2 + i / (metric.series.length - 1) * 84, y: 31 - (value - min) / spread * 28 })))
  return [{ ...config, ...metric, path }]
}))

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
  try {
    if (filteredOrders.value.length) {
      exportOrders(filteredOrders.value)
      notices.push({ title: '订单已导出', description: `已导出 ${filteredOrders.value.length} 笔订单`, path: '/' })
    }
    exportMessage.value = filteredOrders.value.length ? `已导出 ${filteredOrders.value.length} 笔订单` : '所选日期内没有可导出的订单'
  } catch {
    exportMessage.value = '订单导出失败，请重试'
  }
  clearTimeout(messageTimeout)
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
        <div class="dashboard-eyebrow"><span class="dashboard-live-dot" />经营工作台<span class="dashboard-eyebrow-separator" />{{ today }}</div>
        <h1 id="dashboard-title">经营概览</h1>
        <p>查看成交表现、渠道分布与最新订单。</p>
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
        <button v-if="session.can('orders:export')" type="button" class="dashboard-action is-primary" @click="exportReport"><Download />导出订单</button>
      </div>
    </section>

    <section class="dashboard-kpis" aria-label="关键经营指标">
      <GlassCard v-for="(card, index) in cards" :key="card.title" class="dashboard-card dashboard-kpi" :class="`is-${card.tone}`">
        <div class="dashboard-kpi-heading"><span class="dashboard-kpi-icon"><component :is="card.icon" /></span><h2>{{ card.title }}</h2></div>
        <div class="dashboard-kpi-value">{{ card.display(card.value) }}</div>
        <div class="dashboard-kpi-foot">
          <span class="dashboard-delta" :class="{ 'is-negative': card.delta < 0 }"><component :is="card.delta < 0 ? ArrowDownRight : ArrowUpRight" />{{ `${card.delta >= 0 ? '+' : '−'}${Math.abs(card.delta).toFixed(index === 3 ? 2 : 1)}${index === 3 ? 'pp' : '%'}` }}</span>
          <span class="dashboard-kpi-compare">较上期</span>
        </div>
        <svg class="dashboard-spark" viewBox="0 0 88 39" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient :id="`mistora-spark-${index}`" x2="0" y2="1"><stop stop-color="var(--kpi-color)" stop-opacity=".23" /><stop offset="1" stop-color="var(--kpi-color)" stop-opacity="0" /></linearGradient></defs>
          <path :d="`${card.path} L86,39 L2,39 Z`" :fill="`url(#mistora-spark-${index})`" />
          <path :d="card.path" fill="none" stroke="var(--kpi-color)" stroke-width="1.65" stroke-linecap="round" vector-effect="non-scaling-stroke" />
        </svg>
      </GlassCard>
    </section>

    <section class="dashboard-charts" aria-label="经营分析">
      <GlassCard class="dashboard-card dashboard-chart-card">
        <div class="dashboard-panel-heading">
          <div><h2>成交趋势</h2><p>{{ range.days === 7 ? '每日成交金额' : '分段日均成交金额' }} · 与上一周期对比</p></div>
        </div>
        <TrendChart :points="report.points" />
      </GlassCard>
      <GlassCard class="dashboard-card dashboard-chart-card dashboard-channels">
        <div class="dashboard-panel-heading"><div><h2>订单渠道</h2><p>各渠道的订单量占比</p></div></div>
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
            <div class="dashboard-donut-center"><strong>{{ integer.format(selectedChannel?.orders ?? report.count) }}</strong><span>{{ selectedChannel?.label ?? '订单总量' }}</span></div>
          </div>
          <div class="dashboard-channel-legend">
            <button
              v-for="arc in arcs"
              :key="arc.label"
              type="button"
              :aria-pressed="activeChannel === arc.label"
              :aria-label="`${arc.label}，${arc.orders} 笔订单，占 ${arc.share.toFixed(1)}%`"
              @click="activeChannel = activeChannel === arc.label ? null : arc.label"
            ><i :style="{ background: arc.color }" /><span>{{ arc.label }}</span><strong>{{ arc.share.toFixed(1) }}%</strong></button>
          </div>
        </div>
      </GlassCard>
    </section>

    <GlassCard class="dashboard-card dashboard-orders">
      <div class="dashboard-panel-heading dashboard-orders-heading">
        <div><h2>最近订单</h2><p>当前日期范围内的最新交易</p></div>
        <RouterLink v-if="canViewOrders" to="/orders" class="dashboard-view-all">查看全部<ArrowRight /></RouterLink>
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
      <div v-else class="dashboard-order-empty">所选日期内暂无订单</div>
    </GlassCard>
    <Transition name="mistora-pop"><div v-if="exportMessage" class="dashboard-toast" role="status">{{ exportMessage }}</div></Transition>
  </div>
</template>
