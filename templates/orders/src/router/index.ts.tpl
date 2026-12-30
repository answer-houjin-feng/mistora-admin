import { createRouter, createWebHashHistory, type RouterHistory } from 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
  }
}

export function createAppRouter(history: RouterHistory = createWebHashHistory()) {
  return createRouter({
    history,
    routes: [
      {
        path: '/',
        name: 'home',
        // 订单页发出的通知指向 /orders，保留为同一首页的别名。
        alias: '/orders',
        component: () => import('@/pages/orders/index.vue'),
        meta: { title: '订单管理' },
      },
      {
        path: '/:pathMatch(.*)*',
        component: () => import('@/pages/missing/index.vue'),
        meta: { title: '没有这个页面' },
      },
    ],
    scrollBehavior: () => ({ top: 0 }),
  })
}
