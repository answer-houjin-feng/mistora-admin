# Mistora Admin

面向 Vue 3 的管理端起点：从订单到权限，从磨砂玻璃主题到十万行数据实验。无需账号、后端或额外的系统编译器。

Vue 3 · TypeScript · Vite · Pinia · Vue Router · Ant Design Vue · Mistora UI · WebAssembly · MIT

![Mistora Admin 经营概览、渠道分布和最近订单](./docs/preview.jpg)

## 运行

使用 Node.js 24 和 pnpm 10。以下命令只需要当前仓库，不需要同时克隆组件库。

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

打开 `http://localhost:5173`。如果已有 pnpm，命令中的 `corepack pnpm` 可以直接写成 `pnpm`。

### 建议先体验这些操作

1. `⌘ K` / `Ctrl K` 打开命令中心，用键盘进入订单管理。搜索订单、打开详情或导出筛选结果。
2. 在侧栏底部点击账号，切换到「访客」，检查成员管理、订单写入和导出入口。切回管理员再继续操作。
3. 在外观设置里调节主题色、模糊度和透明度，或关闭透明效果。刷新后偏好保留在本机。
4. 在性能实验室滚动到十万行数据的末尾，比较 JavaScript、Worker 和 WASM 的**端到端**耗时。计时包含启动、数据传输和加载开销，WASM 不一定更快。

## 从演示切换到业务

| 入口 | 用途 |
| --- | --- |
| `src/router/navigation.ts`、`src/router/index.ts` | 菜单、命令、路由权限共用同一份配置；业务页按需加载。 |
| `src/stores/session.ts` | 演示角色和权限策略。真实权限必须来自服务端，菜单隐藏不是数据安全边界。 |
| `src/stores/orders.ts`、`src/mock/orders.ts` | 本地订单与状态操作；替换为自己的查询和写入接口。 |
| `src/api/http.ts` | 可选 Axios 客户端：请求超时、取消、并发会话续期；只重试一次 GET/HEAD。 |
| `src/stores/theme.ts`、`src/utils/storage.ts` | 校验并保存主题偏好；缓存支持命名空间和过期时间，不用于保存凭证。 |
| `src/utils/export.ts` | CSV 转义、防公式前缀、文件下载。 |
| `src/utils/timing.ts` | 防抖与节流：支持立即执行、最长等待、取消和立即刷新。 |
| `src/compute/` | Worker 生命周期、可取消的整数金额汇总、WASM 与降级策略。 |

```ts
import { createApiClient } from '@/api/http'
import type { Order } from '@/stores/orders'

const api = createApiClient({ baseURL: '/api' })
export function listOrders(signal: AbortSignal) {
  return api.request<Order[]>({ url: '/orders', signal })
}
```

默认展示的是本地演示数据，刷新会重置角色与业务变更。首页报表、订单列表和导出共用最近 180 天的样本；成交金额只统计已完成订单。上线前请接入登录、服务端授权、持久化和审计；不要保留演示角色切换入口。

## 组件库如何接入

此仓库通过 `@mistora/ui` 的公开入口和 `@mistora/ui/style.css` 引入组件，并用 `@mistora/ui/catalog` 展示发行包中的组件清单，不读取其他仓库的源码。npm 正式发布前，`vendor/` 随仓库提供由 `npm pack` 生成的 MIT 发行包。独立安装时请保留它及锁文件。

如需联调同级的 `mistora-ui` 仓库，可在组件库安装依赖后从本仓库执行：

```sh
(cd ../mistora-ui && npm pack --pack-destination ../mistora-admin/vendor)
corepack pnpm add ./vendor/mistora-ui-0.2.0.tgz
corepack pnpm build
```

发布新版本时替换文件名中的版本。正式 npm 发布且确认包归属后，改用 `pnpm add @mistora/ui@<已发布版本>`，删除不再引用的旧压缩包并更新锁文件。

## 验证与部署

```sh
corepack pnpm test
corepack pnpm build
corepack pnpm preview
corepack pnpm exec playwright install chromium
corepack pnpm test:e2e
```

已安装 Google Chrome 可省略下载浏览器，改用 `PLAYWRIGHT_CHANNEL=chrome corepack pnpm test:e2e`。端到端测试会在独立端口启动生产预览。

部署 `dist/` 到静态服务器即可。路由使用 hash，资源采用相对路径。允许加载同源 Worker 与 `.wasm`，设置正确的 MIME 类型；WASM 不可用时由 Worker 执行 JavaScript，Worker 不可用时退回主线程。

计算输入为 `Uint32Array` 的非负整数分，最多 2,097,152 项，结果为安全整数。仓库提供 `sum.wat` 及对应二进制，修改源码后运行 `corepack pnpm wasm:build`。构建工具 `wabt` 不进入业务包。

## 参与开发

新页面放在 `src/pages/`，在 `src/router/navigation.ts` 配置名称与权限，在 `src/router/index.ts` 注册异步页面。用 `src/stores/session.ts` 声明权限，并在业务操作入口复核。请同时覆盖管理员与访客路径，新增交互时在 `e2e/` 补充浏览器用例。

## License

本项目代码按 [MIT](./LICENSE) 许可。第三方依赖遵循各自的许可证。
