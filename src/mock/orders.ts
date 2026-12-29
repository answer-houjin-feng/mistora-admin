import type { Order } from '@/models/order'
import { localTime, moveDay, toDayKey } from '@/utils/date'

const products = [
  ['无线降噪耳机', 1899],
  ['机械键盘 · 雾灰', 699],
  ['4K 高清显示器', 3299],
  ['便携蓝牙音箱', 499],
  ['双模无线鼠标', 289],
  ['桌面氛围灯', 359],
  ['运动智能手表', 2199],
] as const
const surnames = '陈周叶许林吴赵郑沈徐杨梁刘邱秦胡程张何李唐方顾高陆'
const givenNames = ['亦然', '远', '清禾', '安宁', '屿', '晓彤', '铭', '悦', '棠', '珂', '嘉树', '意', '辰', '然', '青', '沐阳', '舒', '舟']
const channels = ['官方网站', '微信小程序', '移动应用', '线下门店', '官方网站', '微信小程序', '官方网站', '移动应用', '官方网站', '微信小程序']
const statuses: Order['status'][] = ['已完成', '处理中', '已完成', '待支付', '已完成', '已取消', '已完成', '已完成']
const latestOrderNumber = 86230918
const historyDays = 180
const recentDailyVolume = [38, 44, 27, 39, 23, 32, 18, 27, 34, 25, 23, 28, 19, 14]

function customerName(index: number) {
  const customer = (index * 73 + Math.floor(index / 13) * 17) % (surnames.length * givenNames.length)
  return surnames[customer % surnames.length] + givenNames[Math.floor(customer / surnames.length)]
}

/** 覆盖最长 90 天区间及其对照期，查询、报表和导出共用同一份样本。 */
export function makeOrderSnapshot(now = new Date()) {
  const rows: Order[] = []
  const visits: Record<string, number> = {}
  for (let offset = 0; offset < historyDays; offset++) {
    const day = moveDay(now, -offset)
    const count = recentDailyVolume[offset] ?? Math.round(24 + 6 * Math.cos(offset * 0.73) + 4 * Math.sin(offset))
    visits[toDayKey(day)] = Math.round(300 + count * (15 + 4 * Math.sin(offset * 1.3)))
    const lastMinute = offset === 0 ? now.getHours() * 60 + now.getMinutes() : 23 * 60 + 45
    for (let position = 0; position < count; position++) {
      const index = rows.length
      const [product, amount] = products[index % products.length]
      day.setHours(0, Math.max(0, lastMinute - 3 - Math.floor(position * lastMinute / count)))
      rows.push({
        id: `MS${latestOrderNumber - index}`,
        customer: customerName(index),
        product,
        amount,
        status: statuses[index % statuses.length],
        channel: channels[(index + offset) % channels.length],
        createdAt: localTime(day),
      })
    }
  }
  return { rows, visits }
}
