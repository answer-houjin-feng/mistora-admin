import type { Order } from '@/models/order'
import { moveDay, toDayKey } from '@/utils/date'

/** segmentDays 为趋势图每段的天数。各段等长，合计与去重人数才可直接比较。 */
export const ranges = [
  { days: 7, title: '近 7 天', segmentDays: 1 },
  { days: 30, title: '近 30 天', segmentDays: 3 },
  { days: 90, title: '近 90 天', segmentDays: 6 },
] as const

export type ReportRange = typeof ranges[number]
export const metricKeys = ['revenue', 'orders', 'customers', 'conversion'] as const
export type MetricKey = typeof metricKeys[number]

export const integer = new Intl.NumberFormat('zh-CN')
export const money = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY', minimumFractionDigits: 2 })
export const shortDate = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' })
const channelColors = ['#5273ed', '#9c80ec', '#60bad8', '#e696b8']

/** 任意区间都从原始订单与访问量重算：客户在区间内去重，转化率按访问量加权。 */
function summarize(rows: Order[], visits: number) {
  let cents = 0
  let completed = 0
  for (const row of rows) {
    if (row.status !== '已完成') continue
    cents += Math.round(row.amount * 100)
    completed++
  }
  return {
    revenue: cents / 100,
    orders: rows.length,
    customers: new Set(rows.map(row => row.customer)).size,
    conversion: visits ? rows.length / visits * 100 : 0,
    completed,
    visits,
  }
}

export type PeriodSummary = ReturnType<typeof summarize>

export interface TrendPoint {
  label: string
  dateLabel: string
  previousLabel: string
  current: number
  previous: number
}

/** 区间内下单两次及以上的客户数。 */
function repeatCustomers(rows: Order[]) {
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(row.customer, (counts.get(row.customer) ?? 0) + 1)
  let repeat = 0
  for (const count of counts.values()) if (count > 1) repeat++
  return repeat
}

function channelBreakdown(rows: Order[]) {
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(row.channel, (counts.get(row.channel) ?? 0) + 1)
  return Array.from(counts, ([label, orders]) => ({ label, orders }))
    .sort((a, b) => b.orders - a.orders)
    .map((entry, index) => ({
      ...entry,
      color: channelColors[index % channelColors.length],
      share: entry.orders / rows.length * 100,
    }))
}

export function makeReport(range: ReportRange, anchor: Date, rows: readonly Order[], visits: Record<string, number>) {
  const { days, segmentDays } = range
  const start = moveDay(anchor, 1 - days)
  const byDay = new Map<string, Order[]>()
  for (const row of rows) {
    const key = row.createdAt.slice(0, 10)
    const orders = byDay.get(key)
    if (orders) orders.push(row)
    else byDay.set(key, [row])
  }

  function period(first: Date) {
    const dates = Array.from({ length: days }, (_, day) => moveDay(first, day))
    const keys = dates.map(toDayKey)
    const ordersOn = (key: string) => byDay.get(key) ?? []
    const measure = (slice: string[]) => summarize(
      slice.flatMap(ordersOn),
      slice.reduce((total, key) => total + (visits[key] ?? 0), 0),
    )
    const segments = Array.from({ length: days / segmentDays }, (_, index) => {
      const from = index * segmentDays
      const end = shortDate.format(dates[from + segmentDays - 1])
      return {
        end,
        span: segmentDays === 1 ? end : `${shortDate.format(dates[from])} – ${end}`,
        summary: measure(keys.slice(from, from + segmentDays)),
      }
    })
    // 明细保持最新订单在前，折线仍按时间正序。
    return { orders: keys.slice().reverse().flatMap(ordersOn), summary: measure(keys), segments }
  }

  const current = period(start)
  const previous = period(moveDay(start, -days))
  const trends = Object.fromEntries(metricKeys.map(key => [key, current.segments.map((segment, index): TrendPoint => ({
    label: segment.end,
    dateLabel: segment.span,
    previousLabel: previous.segments[index].span,
    current: segment.summary[key],
    previous: previous.segments[index].summary[key],
  }))])) as Record<MetricKey, TrendPoint[]>

  let unpaid = 0
  let processing = 0
  for (const row of current.orders) {
    if (row.status === '待支付') unpaid++
    else if (row.status === '处理中') processing++
  }

  return {
    start,
    summary: current.summary,
    previousSummary: previous.summary,
    trends,
    channels: channelBreakdown(current.orders),
    orders: current.orders,
    unpaid,
    processing,
    repeatCustomers: repeatCustomers(current.orders),
  }
}

export type Report = ReturnType<typeof makeReport>

/** 只用于最近订单列表；导出始终使用 report.orders。 */
export function recentOrders(rows: readonly Order[], channel: string | null, limit = 5) {
  return (channel === null ? rows : rows.filter(row => row.channel === channel)).slice(0, limit)
}

export function linePath(points: readonly { x: number; y: number }[]) {
  return points.map((point, index) => {
    const previous = points[index - 1]
    if (!previous) return `M${point.x},${point.y}`
    const midpoint = (previous.x + point.x) / 2
    return `C${midpoint},${previous.y} ${midpoint},${point.y} ${point.x},${point.y}`
  }).join(' ')
}
