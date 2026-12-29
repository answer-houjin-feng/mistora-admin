import { watch } from 'vue'
import type { Pinia } from 'pinia'
import { createRouter, createWebHashHistory, type RouterHistory } from 'vue-router'
import { useSessionStore, type Permission } from '@/stores/session'
import { navigation, type PagePath } from './navigation'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    permission?: Permission
  }
}

const pages = {
  '/': () => import('@/pages/dashboard/index.vue'),
  '/orders': () => import('@/pages/orders/index.vue'),
  '/team': () => import('@/pages/team/index.vue'),
  '/lab': () => import('@/pages/lab/index.vue'),
  '/components': () => import('@/pages/components/index.vue'),
  '/settings': () => import('@/pages/settings/index.vue'),
} satisfies Record<PagePath, () => Promise<unknown>>

export function createAppRouter(pinia: Pinia, history: RouterHistory = createWebHashHistory()) {
  const session = useSessionStore(pinia)
  const router = createRouter({
    history,
    routes: [
      ...navigation.map(({ path, title, permission }) => ({
        path, component: pages[path], meta: { title, permission },
      })),
      { path: '/:pathMatch(.*)*', component: () => import('@/pages/missing/index.vue'), meta: { title: '没有这个页面' } },
    ],
    scrollBehavior: () => ({ top: 0 }),
  })

  const home = { path: '/', replace: true }
  // 没有权限声明的页面（例如未知地址）可以停留；有权限声明但未授权才回概览。
  const allow = (to: { meta: { permission?: Permission } }) => !to.meta.permission || session.can(to.meta.permission)
  router.beforeEach(to => allow(to) || home)
  // 加载异步页面期间也可能切换身份，此时重新检查，避免显示已经失权的页面。
  router.beforeResolve(to => allow(to) || home)
  watch(() => session.role, () => {
    const { meta } = router.currentRoute.value
    if (meta.permission && !session.can(meta.permission)) void router.replace(home)
  }, { flush: 'sync' })

  return router
}
