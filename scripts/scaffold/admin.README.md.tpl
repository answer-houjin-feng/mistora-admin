# <%appTitle%>

`<%packageName%>` 由 Mistora Admin 的完整模板生成，包含经营概览、订单管理、成员管理、性能实验室、组件中心和外观设置。运行时不需要账号、后端或额外的系统编译器。

Vue 3 · TypeScript · Vite · Pinia · Vue Router · Ant Design Vue · Mistora UI · WebAssembly · MIT

## 运行

需要 Node.js 24。请使用 `corepack pnpm`，它会按 `package.json` 中的 `packageManager` 选择 pnpm 10。pnpm 11 会忽略现有的补丁配置，请不要用它安装依赖。

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

打开 `http://localhost:5173`。端口被占用时 Vite 会改用其他端口，以终端输出为准。可以先试试这些操作：

1. 按 `⌘ K` 或 `Ctrl K` 打开命令中心，搜索页面、订单或成员。
2. 在订单管理中筛选订单、打开详情、修改状态或导出筛选结果。
3. 点击侧栏底部的账号切换到「访客」，查看成员管理、订单编辑和导出入口的变化。
4. 在外观设置中调整明暗模式、强调色、背景模糊和不透明度，刷新后偏好仍然保留。
5. 在性能实验室中比较 JavaScript、Worker 和 WASM 的端到端耗时。计时包含启动和数据传输开销，WASM 不一定更快。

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
| `corepack pnpm wasm:build` | 把 `src/compute/sum.wat` 重新编译为 `sum.wasm` |

首次运行浏览器测试前执行 `corepack pnpm exec playwright install chromium`。已安装 Google Chrome 时，也可以在 macOS 或 Linux 上改用 `PLAYWRIGHT_CHANNEL=chrome corepack pnpm test:e2e`。`.github/workflows/ci.yml` 提供了 GitHub Actions 检查流程，会依次检查 WASM 产物、代码规范、单元测试、构建和浏览器测试。

## 项目结构

| 位置 | 用途 |
| --- | --- |
| `index.html`、`src/main.ts`、`src/layouts/AppShell.vue` | 应用标题与品牌名称。生成时只更新了包名和本说明，界面仍显示 Mistora，可在这几处替换。导出的 CSV 文件名在 `src/utils/export.ts` 中。 |
| `src/router/navigation.ts`、`src/router/index.ts` | 菜单、命令中心和路由权限共用的配置，业务页面按需加载。 |
| `src/pages/` | 各业务页面，例如 `src/pages/dashboard/` 和 `src/pages/orders/`。 |
| `src/stores/session.ts` | 演示角色和权限策略。 |
| `src/stores/orders.ts`、`src/mock/orders.ts` | 本地订单与状态操作，可替换为自己的接口。 |
| `src/api/http.ts` | 可选的 Axios 客户端，支持超时、取消和并发会话续期，只重试一次 GET/HEAD。 |
| `src/stores/theme.ts`、`src/utils/storage.ts` | 主题偏好与本地缓存，不要用来保存凭证。 |
| `src/utils/export.ts` | CSV 转义、防公式前缀和文件下载。 |
| `src/utils/timing.ts` | 可取消的防抖与节流。 |
| `src/compute/` | Worker 生命周期、可取消的整数金额汇总、WASM 与降级策略。 |
| `src/styles/` | 布局样式、断点和复用的 Sass 规则。 |

新增页面时，把页面放进 `src/pages/`，需要新权限时先在 `src/stores/session.ts` 中声明，再在 `src/router/navigation.ts` 中登记名称和权限，在 `src/router/index.ts` 中注册异步组件，并在 `src/layouts/AppShell.vue` 中补充图标。

## 接入业务接口

```ts
import { createApiClient } from '@/api/http'
import type { Order } from '@/stores/orders'

const api = createApiClient({ baseURL: '/api' })
export function listOrders(signal: AbortSignal) {
  return api.request<Order[]>({ url: '/orders', signal })
}
```

默认展示最近 180 天的本地示例数据，刷新页面会重置角色和业务修改。上线前请接入登录、服务端鉴权、持久化和审计，并移除演示角色切换入口。隐藏菜单不能作为数据安全边界。

## 组件库与依赖

依赖版本和 `pnpm-lock.yaml` 沿用 Mistora Admin。业务页面从 `@mistora/ui` 导入组件，`src/main.ts` 引入 `@mistora/ui/style.css`。版本固定在 `package.json` 和 `pnpm-lock.yaml` 中。升级时执行 `corepack pnpm add --save-exact @mistora/ui@x.y.z`（把 `x.y.z` 换成已发布的版本号），然后重新运行测试和构建。组件目录的数量由 `e2e/workspace.spec.ts` 校验，组件增减后需要同步更新。

开发依赖 `wabt` 只用于 `wasm:build`，不会进入构建产物。

## 部署

执行 `corepack pnpm build` 后，把 `dist/` 部署到静态服务器。路由使用 hash 模式，资源使用相对路径。请允许加载同源 Worker 和 `.wasm` 文件，并为 `.wasm` 设置 `application/wasm` 类型。WASM 不可用时改在 Worker 中执行 JavaScript，Worker 不可用时退回主线程。

## 许可

本项目代码来自 Mistora Admin，按 [MIT 许可](./LICENSE) 提供。分发时请保留其中的版权和许可声明。

`patches/` 中的[补丁](./patches/ant-design-vue@4.2.6.patch)修正 Ant Design Vue 4.2.6 下拉框的无障碍属性，遵循 [Ant Design Vue 的 MIT 许可](./patches/ant-design-vue.LICENSE)。其他第三方依赖遵循各自的许可证。构建时会生成 `dist/third-party-licenses.md`，其中包含 Ant Design Icons 的 MIT 声明，部署时请一并保留。
