import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { useSessionStore } from './session'
import { makeOrderSnapshot } from '@/mock/orders'
import { orderStatuses, type Order } from '@/models/order'

export { orderStatuses, type Order }

export const useOrdersStore = defineStore('orders', () => {
  const session = useSessionStore()
  const snapshot = makeOrderSnapshot()
  const rows = shallowRef(snapshot.rows)
  const visits = shallowRef(snapshot.visits)

  function setStatus(id: string, status: Order['status']) {
    if (!session.can('orders:write')) throw new Error('当前角色不能修改订单')
    const index = rows.value.findIndex(row => row.id === id)
    if (index < 0) throw new Error(`找不到订单 ${id}`)
    if (!orderStatuses.includes(status)) throw new Error('无效的订单状态')
    const next = rows.value.slice()
    next[index] = { ...next[index], status }
    rows.value = next
  }

  return { rows, visits, setStatus }
})
