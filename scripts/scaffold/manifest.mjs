// Fixed allowlists. Every listed file is required; nothing else is copied.
const expand = groups => Object.entries(groups).flatMap(([dir, names]) =>
  names.trim().split(/\s+/).map(name => dir ? `${dir}/${name}` : name))

// Used by both templates.
const shared = expand({
  '': '.gitignore LICENSE package.json playwright.config.ts pnpm-lock.yaml tsconfig.json vite.config.ts',
  'patches': 'ant-design-vue.LICENSE ant-design-vue@4.2.6.patch',
  'public': 'brand.svg',
  'src': 'App.vue api/http.ts assets/meridian.svg mock/orders.ts models/order.ts',
  'src/pages': 'orders/index.vue shared/PageHeading.vue shared/pages.scss shared/status.ts',
  'src/stores': 'notices.ts orders.ts session.ts theme.ts',
  'src/styles': '_breakpoints.scss _mixins.scss _shell-base.scss _topbar.scss',
  'src/utils': 'date.ts export.ts storage.ts',
  'tests': 'http.test.ts',
})

const adminOnly = expand({
  '': '.github/workflows/ci.yml index.html',
  'src': 'main.ts router/index.ts router/navigation.ts layouts/AppShell.vue layouts/CommandCenter.vue',
  'src/compute': 'aggregate.worker.ts index.ts protocol.ts sum.ts sum.wasm sum.wat worker-sum.ts',
  'src/pages': `components/ComponentCatalog.vue components/index.vue lab/index.vue lab/sample.ts
    missing/index.vue settings/index.vue shared/StatusBadge.vue team/index.vue`,
  'src/pages/dashboard': `index.vue MistRidge.vue TrendChart.vue insights.ts metrics.ts dashboard.scss
    _channels.scss _charts.scss _metrics.scss _orders.scss _overview.scss`,
  'src/stores': 'team.ts',
  'src/styles': '_popovers.scss _sidebar.scss shell.scss',
  'src/utils': 'timing.ts',
  'tests': 'compute.test.ts dashboard.test.ts foundation.test.ts report.test.ts timing.test.ts',
  'e2e': 'dashboard.spec.ts lab.spec.ts shell.spec.ts workspace.spec.ts',
})

// Stored under templates/orders/ with a `.tpl` suffix so host tooling ignores them.
const ordersOverlay = expand({
  '': 'README.md index.html tests/orders.test.ts e2e/orders.spec.ts',
  'src': 'app.config.ts main.ts layouts/AppShell.vue pages/missing/index.vue router/index.ts styles/shell.scss',
})

// Inserted into the `build` block of the shared vite.config.ts.
const ordersChunks = `
    rollupOptions: {
      output: {
        // 首页即订单页，拆分 Ant Design Vue 以免单个分包过大。语言包被底层引用，留在 ant 中避免循环依赖。
        manualChunks(id) {
          if (!id.includes('/node_modules/') || id.includes('/@mistora/ui/') || id.endsWith('.css')) return
          if (/\\/ant-design-vue\\/es\\/(?:vc-)?(?:table|pagination|dropdown|menu|tree|tree-select|select|virtual-list|checkbox|radio)\\/(?!locale\\/)/.test(id)) return 'ant-table'
          return id.includes('/ant-design-vue/') ? 'ant' : 'vendor'
        },
      },
    },`

export const defaultTemplate = 'admin'

export const templates = {
  admin: {
    summary: 'Full admin app with dashboard, orders, team, lab, components and settings',
    fallbackName: 'mistora-app',
    files: [...shared, ...adminOnly],
    overlay: { 'README.md': 'scripts/scaffold/admin.README.md.tpl' },
  },
  orders: {
    summary: 'Standalone orders app with search, details, status editing and CSV export',
    fallbackName: 'orders-app',
    files: shared,
    overlay: Object.fromEntries(ordersOverlay.map(file => [file, `templates/orders/${file}.tpl`])),
    description: 'Standalone Vue 3 orders app built with Mistora UI',
    dropScripts: ['wasm:build'],
    buildOptions: ordersChunks,
  },
}
