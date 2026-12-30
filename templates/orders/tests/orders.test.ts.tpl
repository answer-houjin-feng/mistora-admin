import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeOrderSnapshot } from '@/mock/orders'
import { createAppRouter } from '@/router'
import { useOrdersStore } from '@/stores/orders'
import { useSessionStore } from '@/stores/session'
import { useThemeStore } from '@/stores/theme'
import { ordersCsv } from '@/utils/export'

function memoryStorage() {
  const entries = new Map<string, string>()
  return {
    get length() { return entries.size },
    clear: () => entries.clear(),
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value) },
    removeItem: (key: string) => { entries.delete(key) },
    key: (index: number) => [...entries.keys()][index] ?? null,
  } satisfies Storage
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.stubGlobal('localStorage', memoryStorage())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('订单数据', () => {
  it('样本订单编号唯一，按下单时间倒序', () => {
    const { rows } = makeOrderSnapshot(new Date(2026, 0, 3, 12, 0))
    expect(new Set(rows.map(row => row.id)).size).toBe(rows.length)
    expect(rows.every((row, index) => index === 0 || rows[index - 1].createdAt >= row.createdAt)).toBe(true)
  })

  it('可以修改订单状态，并拒绝不存在的订单', () => {
    const orders = useOrdersStore()
    const { id } = orders.rows[0]
    orders.setStatus(id, '已取消')
    expect(orders.rows[0].status).toBe('已取消')
    expect(() => orders.setStatus('missing', '已完成')).toThrow('找不到订单')
  })

  it('只读角色不能修改或导出订单', () => {
    const session = useSessionStore()
    const orders = useOrdersStore()
    const before = orders.rows[0]
    session.setRole('viewer')
    expect(session.can('orders:export')).toBe(false)
    expect(() => orders.setStatus(before.id, '已取消')).toThrow('不能修改')
    expect(orders.rows[0]).toEqual(before)
  })

  it('导出对引号、逗号、换行与公式前缀做转义，保留分位', () => {
    const row = useOrdersStore().rows[0]
    const csv = ordersCsv([{ ...row, customer: ' =2+2', product: '"春",\n新', amount: 2.3 }])
    expect(csv).toContain(`"' =2+2","""春"",\n新","2.30"`)
    expect(csv.startsWith('\ufeff')).toBe(true)
  })
})

describe('应用外壳', () => {
  it('首页和 /orders 指向同一订单页，未知地址进入说明页', () => {
    const router = createAppRouter(createMemoryHistory())
    expect(router.resolve('/').name).toBe('home')
    expect(router.resolve('/orders?id=MS1').name).toBe('home')
    expect(router.resolve('/nowhere').meta.title).toBe('没有这个页面')
  })

  it('浅深色切换结果会保存在本机', () => {
    const theme = useThemeStore()
    expect(theme.config.mode).toBe('light')
    theme.toggleMode()
    setActivePinia(createPinia())
    expect(useThemeStore().config.mode).toBe('dark')
  })
})
