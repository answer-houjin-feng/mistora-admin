import type { Order } from '@/models/order'
import { moveDay, toDayKey } from '@/utils/date'

export const ranges = [
  { days: 7, title: '近 7 天', buckets: 7 },
  { days: 30, title: '近 30 天', buckets: 10 },
  { days: 90, title: '近 90 天', buckets: 13 },
] as const

export type ReportRange = typeof ranges[number]

export const integer = new Intl.NumberFormat('zh-CN')
export const money = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY', minimumFractionDigits: 2 })
export const shortDate = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' })
const channelColors = ['#5273ed', '#9c80ec', '#60bad8', '#e696b8']

function sum(values: readonly number[]) {
  return values.reduce((total, value) => total + value, 0)
}

function summarize(rows: Order[], visits: number) {
  const cents = rows.reduce((total, row) =>
    row.status === '已完成' ? total + Math.round(row.amount * 100) : total, 0)
  return {
    revenue: cents / 100,
    orders: rows.length,
    customers: new Set(rows.map(row => row.customer)).size,
    conversion: visits ? rows.length / visits * 100 : 0,
  }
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
  const start = moveDay(anchor, 1 - range.days)
  const byDay = new Map<string, Order[]>()
  for (const row of rows) {
    const key = row.createdAt.slice(0, 10)
    const orders = byDay.get(key)
    if (orders) orders.push(row)
    else byDay.set(key, [row])
  }

  function period(first: Date) {
    const dates = Array.from({ length: range.days }, (_, day) => toDayKey(moveDay(first, day)))
    const daily = dates.map(date => summarize(byDay.get(date) ?? [], visits[date] ?? 0))
    // 明细保持最新订单在前，折线仍按时间正序。
    const orders = dates.slice().reverse().flatMap(date => byDay.get(date) ?? [])
    const summary = summarize(orders, sum(dates.map(date => visits[date] ?? 0)))
    return { orders, summary, daily }
  }

  const current = period(start)
  const previous = period(moveDay(start, -range.days))
  const metrics = (['revenue', 'orders', 'customers', 'conversion'] as const).map(key => {
    const value = current.summary[key]
    const prior = previous.summary[key]
    const delta = key === 'conversion' ? value - prior : prior ? (value - prior) / prior * 100 : 0
    return { key, value, delta, series: current.daily.slice(-12).map(day => day[key]) }
  })
  const points = Array.from({ length: range.buckets }, (_, index) => {
    const from = Math.floor(index * range.days / range.buckets)
    const to = Math.floor((index + 1) * range.days / range.buckets)
    return {
      label: shortDate.format(moveDay(start, to - 1)),
      dateLabel: from + 1 === to ? shortDate.format(moveDay(start, from)) : `${shortDate.format(moveDay(start, from))} – ${shortDate.format(moveDay(start, to - 1))}`,
      current: Math.round(sum(current.daily.slice(from, to).map(day => day.revenue)) / (to - from)),
      previous: Math.round(sum(previous.daily.slice(from, to).map(day => day.revenue)) / (to - from)),
    }
  })
  return {
    start, points, metrics,
    channels: channelBreakdown(current.orders),
    count: current.orders.length,
    orders: current.orders,
  }
}

export function linePath(points: readonly { x: number; y: number }[]) {
  return points.map((point, index) => {
    const previous = points[index - 1]
    if (!previous) return `M${point.x},${point.y}`
    const midpoint = (previous.x + point.x) / 2
    return `C${midpoint},${previous.y} ${midpoint},${point.y} ${point.x},${point.y}`
  }).join(' ')
}
