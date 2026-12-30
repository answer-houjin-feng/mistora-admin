# <%appTitle%>

`<%packageName%>` 是一个独立的订单管理前端，由 Mistora Admin 的 `orders` 模板生成。它支持按关键词、状态和渠道筛选订单，查看订单详情，修改订单状态，并把当前筛选结果导出为 CSV。

Vue 3 · TypeScript · Vite · Pinia · Vue Router · Ant Design Vue · Mistora UI · MIT

## 运行

需要 Node.js 24。请使用 `corepack pnpm`，它会按 `package.json` 中的 `packageManager` 选择 pnpm 10。pnpm 11 会忽略现有的补丁配置，请不要用它安装依赖。

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

打开 `http://localhost:5173`。端口被占用时 Vite 会改用其他端口，以终端输出为准。应用不需要账号或后端，默认使用最近 180 天的本地示例订单。修改的订单状态只保存在内存中，刷新页面后恢复；浅色或深色模式的选择保存在浏览器本地。

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `corepack pnpm dev` | 启动开发服务器，默认端口 5173 |
| `corepack pnpm typecheck` | 检查 TypeScript 和 Vue 类型 |
| `corepack pnpm lint` | 用 oxlint 检查代码 |
| `corepack pnpm test` | 运行 `tests/` 下的 `*.test.ts` 单元测试 |
| `corepack pnpm build` | 类型检查并构建到 `dist/` |
| `corepack pnpm preview` | 在本地预览已构建的 `dist/`，默认端口 4173 |
| `corepack pnpm test:e2e` | 构建后在端口 4183 运行 `e2e/` 下的浏览器测试 |
| `corepack pnpm test:e2e:ci` | 直接运行浏览器测试，需要先执行 `corepack pnpm build` |

首次运行浏览器测试前执行 `corepack pnpm exec playwright install chromium`。已安装 Google Chrome 时，也可以在 macOS 或 Linux 上改用 `PLAYWRIGHT_CHANNEL=chrome corepack pnpm test:e2e`。

## 项目结构

| 位置 | 用途 |
| --- | --- |
| `src/app.config.ts` | 顶栏和浏览器标题中的应用名称。`index.html` 中的初始标题需一并修改。 |
| `src/router/index.ts` | 路由。首页 `/` 展示订单页，`/orders` 是同一页面的别名，其余地址进入说明页。 |
| `src/layouts/AppShell.vue` | 顶栏、浅深色切换和操作通知。 |
| `src/pages/orders/index.vue` | 订单列表、筛选、详情抽屉、状态编辑和导出入口。 |
| `src/stores/orders.ts`、`src/mock/orders.ts` | 订单状态与示例数据，接入后端时从这里替换。 |
| `src/models/order.ts` | 订单字段和可选状态。 |
| `src/stores/session.ts` | 前端权限判断，默认以管理员身份运行，拥有全部订单权限。界面上没有角色切换入口。 |
| `src/api/http.ts` | 预留的 Axios 客户端，支持超时、取消和并发会话续期，只重试一次 GET/HEAD。 |
| `src/utils/export.ts` | CSV 转义、防公式前缀和文件下载，导出文件名也在这里设置。 |
| `src/stores/theme.ts`、`src/utils/storage.ts` | 主题配置与本地偏好缓存，不要用来保存凭证。 |
| `src/styles/shell.scss` | 整体布局与顶栏样式，复用同目录下的基础样式。 |
| `vite.config.ts` | 构建配置，其中 `manualChunks` 负责拆分依赖分包。 |

订单详情通过地址中的 `?id=` 参数打开，例如 `/#/?id=MS86230918`，可以直接分享或刷新。

## 接入自己的接口

`src/api/http.ts` 目前没有被页面调用。可以先封装查询函数，再在 `src/stores/orders.ts` 中用它替换示例数据：

```ts
import { createApiClient } from '@/api/http'
import type { Order } from '@/models/order'

const api = createApiClient({ baseURL: '/api' })
export function listOrders(signal: AbortSignal) {
  return api.request<Order[]>({ url: '/orders', signal })
}
```

开发阶段可在 `vite.config.ts` 中用 `server.proxy` 把 `/api` 转发到后端。上线前请接入登录、服务端鉴权、数据持久化和审计。`src/stores/session.ts` 只控制界面上的入口，不能作为数据安全边界。

## 依赖说明

依赖版本和 `pnpm-lock.yaml` 沿用 Mistora Admin，因此可以直接使用 `--frozen-lockfile` 安装。本项目不包含 WebAssembly 计算模块，因此去掉了 `wasm:build` 脚本。开发依赖 `wabt` 原本供该脚本使用，这里没有用到，也不会进入构建产物。`axios` 只被预留的 `src/api/http.ts` 引用，接入前同样不会进入构建产物。如需移除，执行 `corepack pnpm remove wabt`，锁文件会同步更新。

组件库 `@mistora/ui` 固定了版本，样式在 `src/main.ts` 中引入。升级时执行 `corepack pnpm add --save-exact @mistora/ui@x.y.z`（把 `x.y.z` 换成已发布的版本号），然后重新运行测试和构建。

## 部署

执行 `corepack pnpm build` 后，把 `dist/` 部署到任意静态服务器。路由使用 hash 模式，资源使用相对路径，可以放在子目录下，无需配置服务端回退。

构建时，`vite.config.ts` 中的 `build.rollupOptions.output.manualChunks` 会把依赖拆成三个分包：`ant-table` 放 Ant Design Vue 的表格、分页、选择器等相关组件，`ant` 放其余 Ant Design Vue 组件，`vendor` 放 Vue、Vue Router 等其他第三方依赖，`@mistora/ui` 则随页面代码打包。以后新增较重的组件时，可以按需调整这里的分组。

## 许可

本项目代码来自 Mistora Admin，按 [MIT 许可](./LICENSE) 提供。分发时请保留其中的版权和许可声明。

`patches/` 中的[补丁](./patches/ant-design-vue@4.2.6.patch)修正 Ant Design Vue 4.2.6 下拉框的无障碍属性，遵循 [Ant Design Vue 的 MIT 许可](./patches/ant-design-vue.LICENSE)。其他第三方依赖遵循各自的许可证。构建时会生成 `dist/third-party-licenses.md`，部署时请一并保留。
