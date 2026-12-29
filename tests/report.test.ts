import { expect, it } from 'vitest'
import { makeOrderSnapshot } from '@/mock/orders'
import { makeReport, ranges } from '@/pages/dashboard/metrics'
import { toDayKey } from '@/utils/date'

const now = new Date(2026, 0, 3, 0, 1)
const { rows, visits } = makeOrderSnapshot(now)

it.each(ranges)('$title：跨年日期、指标、渠道与可导出明细一致', range => {
  const report = makeReport(range, now, rows, visits)
  expect(report.points).toHaveLength(range.buckets)
  expect(report.orders[0].createdAt).toContain('2026-01-03')
  expect(report.orders.at(-1)?.createdAt).toContain(toDayKey(report.start))
  expect(new Set(report.orders.map(row => row.id)).size).toBe(report.count)
  expect(report.channels.reduce((sum, item) => sum + item.orders, 0)).toBe(report.count)
  const completed = report.orders.filter(order => order.status === '已完成')
  const revenue = completed.reduce((sum, row) => sum + row.amount, 0)
  expect(report.metrics.find(metric => metric.key === 'revenue')?.value).toBe(revenue)
  expect(report.metrics.find(metric => metric.key === 'orders')?.value).toBe(report.count)
})

it('空周期没有无效比例或无穷值', () => {
  const report = makeReport(ranges[0], now, [], {})
  expect(report.channels).toEqual([])
  expect(report.metrics.every(metric => metric.value === 0 && metric.delta === 0)).toBe(true)
})
