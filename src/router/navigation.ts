import type { Permission } from '@/stores/session'

interface MenuEntry {
  path: string
  title: string
  group: string
  permission: Permission
}

/** 单一菜单清单同时驱动导航、命令中心、文档标题和权限守卫。 */
export const navigation = [
  { path: '/', title: '数据概览', group: '工作空间', permission: 'dashboard:read' },
  { path: '/orders', title: '订单管理', group: '工作空间', permission: 'orders:read' },
  { path: '/team', title: '成员管理', group: '工作空间', permission: 'team:manage' },
  { path: '/lab', title: '性能实验室', group: '开发工具', permission: 'lab:read' },
  { path: '/components', title: '组件中心', group: '开发工具', permission: 'components:read' },
  { path: '/settings', title: '外观设置', group: '偏好设置', permission: 'settings:edit' },
] as const satisfies readonly MenuEntry[]

export type PagePath = typeof navigation[number]['path']
