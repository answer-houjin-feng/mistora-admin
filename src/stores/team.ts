import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useSessionStore } from './session'

export const memberRoles = [
  { value: '管理员', label: '管理员', detail: '与侧栏「管理员」相同，可处理订单、导出并管理成员。' },
  { value: '访客', label: '访客', detail: '与侧栏「访客」相同，只能查看已开放的内容。' },
] as const

export type MemberRole = typeof memberRoles[number]['value']

export interface Member {
  id: number
  name: string
  email: string
  role: MemberRole
}

/** 演示名单。角色名称与会话切换一致，但不改变当前登录身份。 */
export const useTeamStore = defineStore('team', () => {
  const session = useSessionStore()
  const members = ref<Member[]>([
    { id: 1, name: '沈知遥', email: 'zhiyao.shen@example.com', role: '管理员' },
    { id: 2, name: '陆星野', email: 'xingye.lu@example.com', role: '访客' },
    { id: 3, name: '许望舒', email: 'wangshu.xu@example.com', role: '访客' },
  ])
  let nextId = 4

  function requireManager() {
    if (!session.can('team:manage')) throw new Error('当前角色不能管理成员')
  }

  function save(member: Omit<Member, 'id'> & { id?: number }) {
    requireManager()
    if (member.id !== undefined && !members.value.some(item => item.id === member.id)) {
      throw new Error('找不到该成员')
    }
    const id = member.id ?? nextId++
    const next = { ...member, id }
    members.value = member.id === undefined
      ? [...members.value, next]
      : members.value.map(item => item.id === id ? next : item)
    return next
  }

  function remove(id: number) {
    requireManager()
    members.value = members.value.filter(item => item.id !== id)
  }

  return { members, save, remove }
})
