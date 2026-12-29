import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export interface AppNotice {
  id: number
  title: string
  description: string
  path?: string
  read: boolean
}

const LIMIT = 8
let nextId = 1

/** 只记录当前会话里的真实操作，刷新后清空，不做成消息中心。 */
export const useNoticeStore = defineStore('notices', () => {
  const items = ref<AppNotice[]>([])
  const toast = ref<AppNotice>()
  const open = ref(false)
  const unreadCount = computed(() => items.value.filter(item => !item.read).length)

  function push(notice: Omit<AppNotice, 'id' | 'read'>) {
    const item: AppNotice = { ...notice, id: nextId++, read: false }
    items.value = [item, ...items.value].slice(0, LIMIT)
    toast.value = item
    open.value = true
  }

  function markRead(id: number) {
    items.value = items.value.map(item => item.id === id ? { ...item, read: true } : item)
  }

  function markAllRead() {
    items.value = items.value.map(item => ({ ...item, read: true }))
  }

  return { items, toast, open, unreadCount, push, markRead, markAllRead }
})
