import { defineStore } from 'pinia'
import { ref } from 'vue'

export type Role = 'admin' | 'viewer'

const viewerPermissions = [
  'dashboard:read', 'orders:read', 'lab:read', 'components:read', 'settings:edit',
] as const
const adminPermissions = [
  ...viewerPermissions, 'orders:write', 'orders:export', 'team:manage',
] as const

export type Permission = typeof adminPermissions[number]

const permissions: Record<Role, ReadonlySet<Permission>> = {
  viewer: new Set(viewerPermissions),
  admin: new Set(adminPermissions),
}

// 演示账号只在内存中切换。接入真实系统后，角色来自服务端，数据接口必须逐次鉴权。
export const useSessionStore = defineStore('session', () => {
  const role = ref<Role>('admin')

  function setRole(next: Role) {
    role.value = next
  }

  function can(permission: Permission) {
    return permissions[role.value].has(permission)
  }

  return { name: '林知夏', role, setRole, can }
})
