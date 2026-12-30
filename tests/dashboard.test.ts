import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'
import Dashboard from '@/pages/dashboard/index.vue'
import TrendChart from '@/pages/dashboard/TrendChart.vue'
import { buildInsight, businessFact, describeDelta, formatMetric, metricMeta } from '@/pages/dashboard/insights'
import { makeReport, metricKeys, ranges } from '@/pages/dashboard/metrics'
import { useOrdersStore } from '@/stores/orders'
import { useSessionStore } from '@/stores/session'

let pinia: ReturnType<typeof createPinia>

beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
})

async function renderDashboard() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { render: () => null } }] })
  await router.push('/')
  return renderToString(createSSRApp(Dashboard).use(pinia).use(router))
}

describe('经营概览渲染', () => {
  it('默认选中成交金额，四张卡片都可用键盘操作', async () => {
    const html = await renderDashboard()
    const cards = html.match(/<div[^>]*dashboard-kpi [^>]*>/g) ?? []
    expect(cards).toHaveLength(4)
    for (const card of cards) {
      expect(card).toContain('role="button"')
      expect(card).toContain('tabindex="0"')
    }
    expect(cards.map(card => card.includes('aria-pressed="true"'))).toEqual([true, false, false, false])
    expect(html.match(/class="dashboard-kpi-value"/g)).toHaveLength(4)
    expect(html).toContain('aria-label="成交趋势图')
    expect(html).toContain('导出订单')
    expect(html).toContain('查看全部')
    expect(html).not.toContain('dashboard-filter')
    expect(html).not.toContain('客单价')
  })

  it('卡片数值、环比、色调与页头洞察来自同一份报表', async () => {
    const store = useOrdersStore()
    const report = makeReport(ranges[0], new Date(), store.rows, store.visits)
    const html = await renderDashboard()
    const cards = html.match(/<div[^>]*dashboard-kpi [^>]*>/g) ?? []
    expect(html).toContain(buildInsight(report, ranges[0]))
    expect(html).toContain('平均每单')
    metricKeys.forEach((key, index) => {
      const { name, tone } = metricMeta[key]
      const delta = describeDelta(key, report.summary[key], report.previousSummary[key])
      expect(cards[index]).toContain(`is-${tone}`)
      expect(cards[index]).toContain(`${name} ${formatMetric(key, report.summary[key])}，较上期 ${delta.text}`)
    })
  })

  it('访客看不到导出入口', async () => {
    useSessionStore().setRole('viewer')
    const html = await renderDashboard()
    expect(html).not.toContain('导出订单')
    expect(html).not.toContain('dashboard-export-scope')
    expect(html).toContain('查看全部')
  })

  it('没有订单时显示空状态', async () => {
    const store = useOrdersStore()
    store.rows = []
    store.visits = {}
    const html = await renderDashboard()
    expect(html).toContain('所选日期内暂无订单')
    expect(html).not.toMatch(/NaN|Infinity/)
  })

  it.each(metricKeys)('%s 趋势图输出对应图例、坐标与摘要', async key => {
    const store = useOrdersStore()
    const report = makeReport(ranges[1], new Date(), store.rows, store.visits)
    const fact = businessFact(key, report)
    const html = await renderToString(createSSRApp({
      render: () => h(TrendChart, { points: report.trends[key], metric: key, segmentDays: ranges[1].segmentDays, fact }),
    }))
    const expected = { revenue: ['成交金额', '万'], orders: ['订单量', '笔'], customers: ['下单客户', '位'], conversion: ['转化率', '%'] }[key]
    expect(html).toContain(`本期${expected[0]}`)
    expect(html).toContain(`上期${expected[0]}`)
    expect(html).toContain(expected[1])
    expect(html).toContain(fact.value)
    expect(html).toContain('dashboard-plot-mark is-peak')
  })
})
