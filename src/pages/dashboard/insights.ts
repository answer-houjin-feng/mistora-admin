import { integer, money, type MetricKey, type PeriodSummary, type Report, type ReportRange, type TrendPoint } from './metrics'

const oneDecimal = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 })
const tickFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const yuan = (value: number) => `¥${integer.format(Math.round(value))}`
const percent = (part: number, whole: number) => `${(whole ? part / whole * 100 : 0).toFixed(1)}%`

/** 平均每单金额 = 成交金额 ÷ 已完成订单数。 */
const averageOrder = (summary: PeriodSummary) => summary.completed ? summary.revenue / summary.completed : 0

interface MetricMeta {
  name: string
  short: string
  tone: 'blue' | 'purple' | 'cyan' | 'pink'
  chart: string
  unit: string
  scope: (segmented: boolean) => string
}

export const metricMeta: Record<MetricKey, MetricMeta> = {
  revenue: {
    name: '成交金额', short: '成交金额', tone: 'blue', chart: '成交趋势', unit: '元',
    scope: segmented => `${segmented ? '段内' : ''}合计已完成订单金额`,
  },
  orders: {
    name: '订单总量', short: '订单量', tone: 'purple', chart: '订单趋势', unit: '笔',
    scope: segmented => `${segmented ? '段内' : ''}合计全部状态的订单`,
  },
  customers: {
    name: '下单客户', short: '下单客户', tone: 'cyan', chart: '客户趋势', unit: '位',
    scope: segmented => segmented ? '段内去重，各段不可相加' : '当日去重，各日不可相加',
  },
  conversion: {
    name: '下单转化率', short: '转化率', tone: 'pink', chart: '转化率趋势', unit: '%',
    scope: segmented => segmented ? '段内订单数 ÷ 访问量，按访问量加权' : '当日订单数 ÷ 访问量',
  },
}

export function formatMetric(key: MetricKey, value: number) {
  if (key === 'revenue') return money.format(value)
  if (key === 'conversion') return `${value.toFixed(2)}%`
  return integer.format(value)
}

/** 趋势图与摘要使用的带单位数值。 */
export function formatTrend(key: MetricKey, value: number) {
  if (key === 'revenue') return yuan(value)
  if (key === 'conversion') return `${value.toFixed(2)}%`
  return `${integer.format(value)} ${metricMeta[key].unit}`
}

type DeltaTone = 'up' | 'down' | 'flat' | 'none'
interface Delta { tone: DeltaTone; text: string }

/** 全页唯一的环比口径：转化率比较百分点差，其余比较变化率；上期为 0 时不给出变化率。 */
export function describeDelta(key: MetricKey, current: number, previous: number): Delta {
  const ratio = key === 'conversion'
  if (!ratio && !previous) return current ? { tone: 'none', text: '上期为 0' } : { tone: 'flat', text: '0.0%' }
  const value = ratio ? current - previous : (current - previous) / previous * 100
  const digits = Math.abs(value).toFixed(ratio ? 2 : 1)
  const unit = ratio ? 'pp' : '%'
  if (Number(digits) === 0) return { tone: 'flat', text: `${digits}${unit}` }
  return value > 0 ? { tone: 'up', text: `+${digits}${unit}` } : { tone: 'down', text: `−${digits}${unit}` }
}

const change = (current: number, previous: number) => describeDelta('revenue', current, previous)

function changePhrase({ tone, text }: Delta) {
  return tone === 'flat' ? '持平' : `${tone === 'up' ? '增长' : '下降'} ${text.slice(1)}`
}

function versus(delta: Delta) {
  return delta.tone === 'flat' ? '与上期持平' : `较上期${changePhrase(delta)}`
}

function channelSentence({ channels }: Report) {
  const [lead] = channels
  const share = `${lead.share.toFixed(1)}%`
  const tied = channels.filter(channel => channel.orders === lead.orders)
  if (channels.length === 1) return `订单全部来自${lead.label}。`
  if (tied.length === 1) return `${lead.label}订单最多，占 ${share}。`
  const names = tied.length === 2 ? `${tied[0].label}与${tied[1].label}` : `${tied.length} 个渠道`
  return `${names}订单并列最多，各占 ${share}。`
}

/** 页头洞察：用两句话说明成交金额变化由已完成订单数还是平均每单金额驱动。 */
export function buildInsight(report: Report, range: ReportRange) {
  const period = range.title
  const { summary, previousSummary } = report
  if (!summary.orders) return `${period}暂无订单。可以切换到其他周期查看。`
  if (!summary.completed) return `${period}有 ${integer.format(summary.orders)} 笔订单，暂无成交。${channelSentence(report)}`

  const count = `${integer.format(summary.completed)} 笔`
  const average = averageOrder(summary)
  const priorAverage = averageOrder(previousSummary)
  if (!previousSummary.revenue || !summary.revenue) {
    return `${period}完成 ${count}${previousSummary.revenue ? '' : '，上期没有成交金额'}。平均每单 ${yuan(average)}。`
  }

  const total = change(summary.revenue, previousSummary.revenue)
  const volume = change(summary.completed, previousSummary.completed)
  const price = change(average, priorAverage)
  const priceText = `平均每单 ${yuan(average)}，${versus(price)}。`
  const rising = total.tone === 'up'
  const effect = rising ? '推高了成交金额' : '拉低了成交金额'
  // 成交金额 = 已完成订单数 × 平均每单，按对数拆分两者的贡献。
  const volumeShare = Math.log(summary.completed / previousSummary.completed) / Math.log(summary.revenue / previousSummary.revenue)

  if (total.tone === 'flat') return `${period}成交金额与上期持平。${priceText}`
  if (volume.tone === total.tone && price.tone === total.tone && volumeShare > 1 / 3 && volumeShare < 2 / 3) {
    return `${period}已完成订单${changePhrase(volume)}，与平均每单金额共同${effect}。${priceText}`
  }
  if (volume.tone === total.tone && (volumeShare >= .5 || price.tone !== total.tone)) {
    return `${period}已完成订单${changePhrase(volume)}，${effect}。${priceText}`
  }
  if (price.tone === total.tone) {
    return `${period}平均每单${rising ? '升至' : '降至'} ${yuan(average)}，${effect}。完成 ${count}，${versus(volume)}。`
  }
  return `${period}成交金额${versus(total)}。${priceText}`
}

export function trendScope(key: MetricKey, segmentDays: number) {
  const meta = metricMeta[key]
  const segmented = segmentDays > 1
  return `${segmented ? `每 ${segmentDays} 天一段` : '按日统计'}，${meta.scope(segmented)}，单位：${meta.unit}`
}

export function trendAriaLabel(key: MetricKey, segmentDays: number) {
  const meta = metricMeta[key]
  const step = segmentDays > 1 ? `每 ${segmentDays} 天` : '每日'
  return `${meta.chart}图，${step}${meta.short}，单位${meta.unit === '%' ? '百分比' : meta.unit}，使用左右方向键浏览数据`
}

/** 并列最高时取最近的一个点。 */
export function peakIndex(points: readonly TrendPoint[]) {
  let peak = -1
  points.forEach((point, index) => {
    if (point.current > 0 && (peak < 0 || point.current >= points[peak].current)) peak = index
  })
  return peak
}

export function businessFact(key: MetricKey, report: Report): { label: string; value: string; note: string } {
  const { summary, previousSummary, unpaid, processing } = report
  switch (key) {
    case 'revenue':
      return {
        label: '平均每单',
        value: summary.completed ? yuan(averageOrder(summary)) : '—',
        note: `已完成 ${integer.format(summary.completed)} 笔（${percent(summary.completed, summary.orders)}）`,
      }
    case 'orders':
      return {
        label: '待跟进订单',
        value: `${integer.format(unpaid + processing)} 笔`,
        note: `待支付 ${integer.format(unpaid)}，处理中 ${integer.format(processing)}`,
      }
    case 'customers':
      return {
        label: '复购客户',
        value: `${integer.format(report.repeatCustomers)} 位`,
        note: summary.customers
          ? `占 ${percent(report.repeatCustomers, summary.customers)}，人均 ${oneDecimal.format(summary.orders / summary.customers)} 笔`
          : '暂无下单客户',
      }
    case 'conversion':
      return {
        label: '访问量',
        value: `${integer.format(summary.visits)} 次`,
        note: previousSummary.visits
          ? `较上期${signed(describeDelta('orders', summary.visits, previousSummary.visits))}，带来 ${integer.format(summary.orders)} 笔`
          : summary.visits ? `带来 ${integer.format(summary.orders)} 笔订单` : '暂无访问记录',
      }
  }
}

function signed(delta: Delta) {
  return delta.tone === 'flat' ? '持平' : ` ${delta.text}`
}

const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]

/** 纵轴从 0 起，四等分，顶部留出余量；计数类指标的刻度为整数。 */
export function trendScale(key: MetricKey, points: readonly TrendPoint[]) {
  const max = Math.max(0, ...points.map(point => Math.max(point.current, point.previous)))
  const count = key === 'orders' || key === 'customers'
  let step = key === 'revenue' ? 1000 : key === 'conversion' ? 1 : 5
  if (max > 0) {
    const raw = max * 1.04 / 4
    const magnitude = 10 ** Math.floor(Math.log10(raw))
    const candidates = steps.map(factor => Number((factor * magnitude).toPrecision(12)))
    step = candidates.find(candidate => candidate >= raw && (!count || Number.isInteger(candidate))) ?? magnitude * 10
    if (count) step = Math.max(1, Math.ceil(step))
  }
  const ticks = [4, 3, 2, 1, 0].map(index => Number((index * step).toPrecision(12)))
  return { top: ticks[0], ticks }
}

export function formatTick(key: MetricKey, tick: number, top: number) {
  if (key === 'conversion') return `${tickFormat.format(tick)}%`
  if (top >= (key === 'revenue' ? 10000 : 100000)) return tick ? `${tickFormat.format(tick / 10000)}万` : '0'
  return tickFormat.format(tick)
}

/** 估算数值的 em 宽度（按等宽字体保守取值），换算成不超出卡片的 cqi 字号。 */
export function fitSize(text: string) {
  let width = 0
  for (const char of text) width += char === '%' ? .92 : .62
  return (96 / Math.max(width, 1)).toFixed(2)
}
