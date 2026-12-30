import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionStore } from '@/stores/session'
import { useThemeStore } from '@/stores/theme'
import { useOrdersStore } from '@/stores/orders'
import { useTeamStore } from '@/stores/team'
import { navigation } from '@/router/navigation'
import { ordersCsv } from '@/utils/export'
import { createCache } from '@/utils/storage'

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
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('成员写入权限', () => {
  it('管理员可以新增、编辑和移除成员', () => {
    const team = useTeamStore()
    const member = team.save({ name: '测试成员', email: 'member@example.com', role: '访客' })
    expect(team.members).toContainEqual(member)
    team.save({ ...member, role: '管理员' })
    expect(team.members.find(row => row.id === member.id)?.role).toBe('管理员')
    team.remove(member.id)
    expect(team.members.some(row => row.id === member.id)).toBe(false)
  })

  it('拒绝编辑不存在的成员，名单保持不变', () => {
    const team = useTeamStore()
    const before = team.members.map(item => ({ ...item }))
    expect(() => team.save({ id: 99, name: '幽灵成员', email: 'ghost@example.com', role: '访客' })).toThrow('找不到该成员')
    expect(team.members).toEqual(before)
  })

  it.each(['新增', '编辑', '移除'])('切换为访客后不能%s成员', (action) => {
    const team = useTeamStore()
    const before = team.members.map(item => ({ ...item }))
    useSessionStore().setRole('viewer')
    expect(() => {
      if (action === '新增') team.save({ name: '测试', email: 'test@example.com', role: '访客' })
      if (action === '编辑') team.save({ ...before[0], name: '修改' })
      if (action === '移除') team.remove(before[0].id)
    }).toThrow('不能管理成员')
    expect(team.members).toEqual(before)
  })
})

describe('权限与订单', () => {
  it('管理员和只读账号共享一份菜单策略，写权限还在操作入口复核', () => {
    const session = useSessionStore()
    const orders = useOrdersStore()
    const menu = () => navigation.filter(item => session.can(item.permission)).map(item => item.path)
    expect(menu()).toContain('/team')
    const row = orders.rows[0]
    orders.setStatus(row.id, '已取消')
    session.setRole('viewer')
    expect(menu()).not.toContain('/team')
    expect(menu()).toContain('/orders')
    expect(session.can('orders:export')).toBe(false)
    expect(() => orders.setStatus(row.id, '已完成')).toThrow('不能修改')
    expect(orders.rows[0].status).toBe('已取消')
  })

  it('导出对引号、逗号、换行与公式前缀做转义，保留分位', () => {
    const row = useOrdersStore().rows[0]
    const csv = ordersCsv([{ ...row, customer: ' =2+2', product: '"春",\n新', amount: 2.3 }])
    expect(csv).toContain(`"' =2+2","""春"",\n新","2.30"`)
    expect(csv.startsWith('\ufeff')).toBe(true)
  })
})

describe('偏好与本地缓存', () => {
  it('校验旧主题，持久化有效属性，支持恢复默认', () => {
    const store = useThemeStore()
    const defaults = { ...store.config }
    store.update({ mode: 'dark', accent: 'invalid', opacity: -2, blur: 150 })
    setActivePinia(createPinia())
    const restored = useThemeStore()
    expect(restored.config).toEqual({ ...defaults, mode: 'dark', opacity: 0.4, blur: 36 })
    restored.reset()
    expect(restored.config).toEqual(defaults)
  })

  it('隔离命名空间，清理过期值，拒绝访问存储时不阻断应用', () => {
    vi.useFakeTimers()
    const cache = createCache('a')
    expect(cache.write('item', 0, 100)).toBe(true)
    expect(cache.read('item')).toBe(0)
    expect(createCache('b').read('item')).toBeUndefined()
    vi.advanceTimersByTime(100)
    expect(cache.read('item')).toBeUndefined()
    expect(localStorage.length).toBe(0)
    const denied = createCache('c', () => { throw new Error('Blocked') })
    expect(denied.write('item', 42)).toBe(false)
    expect(denied.read('item')).toBeUndefined()
  })
})
