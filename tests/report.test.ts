import { describe, expect, it } from 'vitest'
import { makeOrderSnapshot } from '@/mock/orders'
import type { Order } from '@/models/order'
import { buildInsight, businessFact, describeDelta, formatTick, formatTrend, peakIndex, trendAriaLabel, trendScale, trendScope } from '@/pages/dashboard/insights'
import { makeReport, metricKeys, ranges, recentOrders } from '@/pages/dashboard/metrics'
import { moveDay, toDayKey } from '@/utils/date'

const now = new Date(2026, 0, 3, 0, 1)
const { rows, visits } = makeOrderSnapshot(now)

const segmentCounts = { 7: 7, 30: 10, 90: 15 }
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0)
const label = (date: Date) => `${date.getMonth() + 1}/${date.getDate()}`

it.each(ranges)('$title：跨年日期、指标、渠道与可导出明细一致', range => {
  const report = makeReport(range, now, rows, visits)
  for (const key of metricKeys) {
    const trend = report.trends[key]
    expect(trend).toHaveLength(segmentCounts[range.days])
    expect(trend[0].dateLabel.startsWith(label(report.start))).toBe(true)
    expect(trend[0].dateLabel.startsWith('1/')).toBe(false)
    expect(trend.at(-1)?.label).toBe('1/3')
    expect(trend.at(-1)?.previousLabel.endsWith(label(moveDay(report.start, -1)))).toBe(true)
  }
  expect(report.orders[0].createdAt).toContain('2026-01-03')
  expect(report.orders.at(-1)?.createdAt).toContain(toDayKey(report.start))
  expect(new Set(report.orders.map(row => row.id)).size).toBe(report.summary.orders)
  expect(report.channels.reduce((sum, item) => sum + item.orders, 0)).toBe(report.summary.orders)
  const completed = report.orders.filter(order => order.status === '已完成')
  const revenue = completed.reduce((sum, row) => sum + row.amount, 0)
  expect(report.summary.revenue).toBe(revenue)
  expect(report.summary.completed).toBe(completed.length)
  expect(report.summary.orders).toBe(report.orders.length)
  expect(total(report.trends.revenue.map(point => point.current))).toBe(revenue)
  expect(total(report.trends.orders.map(point => point.current))).toBe(report.orders.length)
})

it.each(ranges)('$title：空周期没有无效比例或无穷值', range => {
  const report = makeReport(range, now, [], {})
  expect(report.channels).toEqual([])
  expect(Object.values(report.summary).every(value => value === 0)).toBe(true)
  for (const key of metricKeys) {
    expect(describeDelta(key, report.summary[key], report.previousSummary[key]).tone).toBe('flat')
    expect(report.trends[key]).toHaveLength(segmentCounts[range.days])
    expect(report.trends[key].every(point => point.current === 0 && point.previous === 0)).toBe(true)
  }
})

describe('联动趋势与经营洞察', () => {
  let serial = 0
  const order = (offset: number, patch: Partial<Order> = {}): Order => ({
    id: `T${++serial}`, customer: '甲', product: '键盘', amount: 100, status: '已完成', channel: '官方网站',
    createdAt: `${toDayKey(moveDay(now, offset))} 10:00`, ...patch,
  })
  const day = (offset: number) => toDayKey(moveDay(now, offset))

  it.each(ranges)('$title：四项指标按等长分段，本期与上期都取自真实订单', range => {
    const report = makeReport(range, now, rows, visits)
    const size = range.segmentDays
    expect(range.days / size).toBe(segmentCounts[range.days])
    if (range.days === 7) expect(size).toBe(1)
    else expect(size).toBeGreaterThan(1)

    for (const [side, shift] of [['current', 0], ['previous', -range.days]] as const) {
      const expected = Array.from({ length: range.days / size }, (_, index) => {
        const keys = new Set(Array.from({ length: size }, (_, d) => toDayKey(moveDay(report.start, shift + index * size + d))))
        const slice = rows.filter(row => keys.has(row.createdAt.slice(0, 10)))
        const seen = total([...keys].map(key => visits[key]))
        return {
          revenue: total(slice.filter(row => row.status === '已完成').map(row => row.amount)),
          orders: slice.length,
          customers: new Set(slice.map(row => row.customer)).size,
          conversion: slice.length / seen * 100,
        }
      })
      for (const key of metricKeys) {
        expect(report.trends[key]).toHaveLength(expected.length)
        report.trends[key].forEach((point, index) => expect(point[side]).toBeCloseTo(expected[index][key], 6))
      }
      const summary = side === 'current' ? report.summary : report.previousSummary
      expect(total(report.trends.revenue.map(point => point[side]))).toBe(summary.revenue)
      expect(total(report.trends.orders.map(point => point[side]))).toBe(summary.orders)
    }
    for (const key of metricKeys) {
      // 本期与上期同量纲：两期均值之比应接近整期之比。
      const mean = (side: 'current' | 'previous') => total(report.trends[key].map(point => point[side]))
      const trendRatio = mean('current') / mean('previous')
      const periodRatio = report.summary[key] / report.previousSummary[key]
      expect(Math.abs(trendRatio / periodRatio - 1)).toBeLessThan(.2)
    }
    expect(report.unpaid).toBe(report.orders.filter(row => row.status === '待支付').length)
    expect(report.processing).toBe(report.orders.filter(row => row.status === '处理中').length)
  })

  it('分段客户去重、转化率按访问量加权', () => {
    // 近 30 天首段为 -29、-28、-27 天，上期对应段再往前 30 天。
    const data = [
      order(-29), order(-28), order(-28, { customer: '乙', status: '待支付' }), order(-27, { customer: '乙', amount: 50.5 }),
      order(-59, { customer: '丙' }), order(-58, { customer: '丙' }),
    ]
    const report = makeReport(ranges[1], now, data, { [day(-29)]: 10, [day(-28)]: 90, [day(-59)]: 20, [day(-58)]: 20 })
    expect(report.trends.customers[0]).toMatchObject({ current: 2, previous: 1 })
    expect(report.trends.orders[0]).toMatchObject({ current: 4, previous: 2 })
    expect(report.trends.revenue[0]).toMatchObject({ current: 250.5, previous: 200 })
    expect(report.trends.conversion[0].current).toBeCloseTo(4)
    expect(report.trends.conversion[0].previous).toBeCloseTo(5)
    expect(report.trends.conversion[1]).toMatchObject({ current: 0, previous: 0 })
    expect(report.trends.orders[0].dateLabel).toBe('12/5 – 12/7')
    expect(report.trends.orders[0].previousLabel).toBe('11/5 – 11/7')
    expect(report.repeatCustomers).toBe(2)
    expect(report.unpaid).toBe(1)
  })

  it('整期客户跨段去重、整期转化率按访问量加权', () => {
    const data = [order(-29), order(-20), order(-20), order(0, { customer: '乙' }), order(-59), order(-40)]
    const report = makeReport(ranges[1], now, data, { [day(-29)]: 10, [day(-20)]: 80, [day(0)]: 110, [day(-59)]: 50 })
    expect(total(report.trends.customers.map(point => point.current))).toBe(3)
    expect(report.summary.customers).toBe(2)
    expect(report.previousSummary.customers).toBe(1)
    expect(report.summary.conversion).toBeCloseTo(2)
    expect(report.previousSummary.conversion).toBeCloseTo(4)
    expect(describeDelta('conversion', report.summary.conversion, report.previousSummary.conversion).text).toBe('−2.00pp')
  })

  it('口径、单位与键盘提示随指标和周期变化', () => {
    expect(trendAriaLabel('revenue', 1)).toMatch(/^成交趋势图.*左右方向键/)
    expect(trendScope('revenue', 1)).toContain('按日统计')
    expect(trendScope('customers', 3)).toMatch(/每 3 天一段.*去重.*单位：位/)
    expect(trendScope('conversion', 6)).toMatch(/每 6 天一段.*加权.*单位：%/)
    expect(new Set(metricKeys.map(key => trendAriaLabel(key, 3))).size).toBe(4)
    expect(formatTrend('revenue', 1234.4)).toBe('¥1,234')
    expect(formatTrend('orders', 12)).toBe('12 笔')
    expect(formatTrend('customers', 8)).toBe('8 位')
    expect(formatTrend('conversion', 3.456)).toBe('3.46%')
  })

  it('涨跌幅：转化率用百分点，上期为 0 时不给变化率', () => {
    expect(describeDelta('revenue', 150, 100)).toMatchObject({ tone: 'up', text: '+50.0%' })
    expect(describeDelta('orders', 80, 100)).toMatchObject({ tone: 'down', text: '−20.0%' })
    expect(describeDelta('conversion', 4, 3.5)).toMatchObject({ tone: 'up', text: '+0.50pp' })
    expect(describeDelta('customers', 450, 450).tone).toBe('flat')
    expect(describeDelta('orders', 5, 0)).toEqual({ tone: 'none', text: '上期为 0' })
  })

  it('页头洞察用两句话说明成交金额变化的来源', () => {
    const insight = (data: Order[], range: typeof ranges[number] = ranges[0]) => buildInsight(makeReport(range, now, data, {}), range)
    const unpaid = (channel: string) => order(-1, { status: '待支付', channel })
    const data = [order(0, { amount: 300 }), order(-1, { amount: 100 }), unpaid('线下门店'), order(-7, { amount: 200 })]

    expect(insight(data)).toBe('近 7 天已完成订单增长 100.0%，推高了成交金额。平均每单 ¥200，与上期持平。')
    expect(insight([order(0, { amount: 150 }), order(-7)])).toBe('近 7 天平均每单升至 ¥150，推高了成交金额。完成 1 笔，与上期持平。')
    expect(insight([order(0), order(-7), order(-8)])).toBe('近 7 天已完成订单下降 50.0%，拉低了成交金额。平均每单 ¥100，与上期持平。')
    expect(insight([order(0, { amount: 200 }), order(0, { amount: 200 }), order(-7)]))
      .toBe('近 7 天已完成订单增长 100.0%，与平均每单金额共同推高了成交金额。平均每单 ¥200，较上期增长 100.0%。')
    expect(insight([order(0), order(-7)])).toBe('近 7 天成交金额与上期持平。平均每单 ¥100，与上期持平。')
    expect(insight(data.slice(0, 3))).toBe('近 7 天完成 2 笔，上期没有成交金额。平均每单 ¥200。')
    expect(insight([unpaid('线下门店')])).toBe('近 7 天有 1 笔订单，暂无成交。订单全部来自线下门店。')
    expect(insight([unpaid('官方网站'), unpaid('官方网站'), unpaid('线下门店')])).toContain('官方网站订单最多，占 66.7%。')
    expect(insight([unpaid('官方网站'), unpaid('线下门店')])).toContain('官方网站与线下门店订单并列最多，各占 50.0%。')
    expect(insight([], ranges[1])).toBe('近 30 天暂无订单。可以切换到其他周期查看。')

    const samples = ranges.map(range => insight(rows, range))
    expect(new Set(samples).size).toBe(3)
    for (const text of samples) expect(text).toMatch(/^[^。；;]+。[^。；;]+。$/)
  })

  it('平均每单按已完成订单数计算', () => {
    const data = [order(0, { amount: 300 }), order(-1, { amount: 100 }), order(-1, { customer: '乙', status: '待支付' })]
    expect(businessFact('revenue', makeReport(ranges[0], now, data, {})))
      .toEqual({ label: '平均每单', value: '¥200', note: '已完成 2 笔（66.7%）' })
  })

  it('纵轴覆盖全部数据，计数刻度为整数，空数据也有效', () => {
    const point = (current: number, previous = 0) => ({ label: '', dateLabel: '', previousLabel: '', current, previous })
    for (const range of ranges) {
      for (const source of [rows, []]) {
        const report = makeReport(range, now, source, visits)
        for (const key of metricKeys) {
          const { top, ticks } = trendScale(key, report.trends[key])
          expect(top).toBeGreaterThan(Math.max(...report.trends[key].flatMap(p => [p.current, p.previous])))
          expect(ticks).toHaveLength(5)
          expect(ticks[4]).toBe(0)
          if (key === 'orders' || key === 'customers') expect(ticks.every(Number.isInteger)).toBe(true)
          expect(new Set(ticks.map(tick => formatTick(key, tick, top))).size).toBe(5)
          const fact = businessFact(key, report)
          expect(`${fact.value}${fact.note}`).not.toMatch(/NaN|Infinity|undefined/)
        }
      }
    }
    expect(trendScale('orders', [point(3)]).ticks.every(Number.isInteger)).toBe(true)
    expect(trendScale('orders', [point(5)]).ticks.every(Number.isInteger)).toBe(true)
    expect(formatTick('revenue', 40000, 40000)).toBe('4万')
    expect(formatTick('conversion', 1.5, 6)).toBe('1.5%')
    expect(peakIndex([point(2), point(5), point(5), point(1)])).toBe(2)
    expect(peakIndex([point(0), point(0)])).toBe(-1)
  })

  it('最近订单先按渠道筛选再截取，导出明细保持全量', () => {
    const report = makeReport(ranges[0], now, rows, visits)
    const before = report.orders.length
    expect(recentOrders(report.orders, null)).toEqual(report.orders.slice(0, 5))
    for (const { label } of report.channels) {
      const picked = recentOrders(report.orders, label)
      expect(picked).toHaveLength(5)
      expect(picked).toEqual(report.orders.filter(row => row.channel === label).slice(0, 5))
    }
    expect(recentOrders(report.orders, '不存在的渠道')).toEqual([])
    expect(report.orders).toHaveLength(before)
  })
})
