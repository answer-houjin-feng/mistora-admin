# Mistora Admin

面向 Vue 3 的管理端起点：从订单到权限，从磨砂玻璃主题到十万行数据实验。无需账号、后端或额外的系统编译器。

Vue 3 · TypeScript · Vite · Pinia · Vue Router · Ant Design Vue · Mistora UI · WebAssembly · MIT

![Mistora Admin 经营概览、渠道分布和最近订单](./docs/preview.jpg)

## 运行

使用 Node.js 24。安装和脚本请用 `corepack pnpm`，或确认当前就是项目指定的 pnpm 10（见 `packageManager`）。pnpm 11 会忽略现有补丁字段，不要用它安装或运行本仓库。以下命令只需要当前仓库，不需要同时克隆组件库。

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

打开 `http://localhost:5173`。只有在 `pnpm -v` 显示 10.x 时，才可以把命令中的 `corepack pnpm` 写成 `pnpm`。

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

组件库由 npm 安装，版本固定在 `package.json` 和 `pnpm-lock.yaml`。业务页面从 `@mistora/ui` 导入组件，入口加载 `@mistora/ui/style.css`，组件目录使用 `@mistora/ui/catalog`。升级时用 `corepack pnpm add --save-exact @mistora/ui@版本号` 指定已发布版本，然后运行下方检查。

当前 `@mistora/ui@0.2.2` 由 `patches/@mistora__ui@0.2.2.patch` 暂时带入命令中心检索上限、表单浮层等修复。等新版本覆盖这些修复后，再按标准方式移除对应补丁。接入只依赖当前仓库，不需要同时克隆组件库。

## 验证与部署

```sh
corepack pnpm test
corepack pnpm exec playwright install chromium
corepack pnpm test:e2e
```

已安装 Google Chrome 可省略下载浏览器，改用 `PLAYWRIGHT_CHANNEL=chrome corepack pnpm test:e2e`。本地 `test:e2e` 会自动构建再跑 Playwright；CI 在独立的 `build` 步骤之后执行 `test:e2e:ci`，避免重复构建。端到端测试在独立端口 `4183` 启动生产预览。

如需本地查看生产包，可在可选的 `pnpm build` 之后运行 `pnpm preview`。`preview` 会占用端口并持续运行，且需要已有 `dist/`，默认端口仍是 `4173`。

部署 `dist/` 到静态服务器即可。路由使用 hash，资源采用相对路径。允许加载同源 Worker 与 `.wasm`，设置正确的 MIME 类型；WASM 不可用时由 Worker 执行 JavaScript，Worker 不可用时退回主线程。

计算输入为 `Uint32Array` 的非负整数分，最多 2,097,152 项，结果为安全整数。仓库提供 `sum.wat` 及对应二进制，修改源码后运行 `corepack pnpm wasm:build`。构建工具 `wabt` 不进入业务包。

## 参与开发

新页面放在 `src/pages/`，在 `src/router/navigation.ts` 配置名称与权限，在 `src/router/index.ts` 注册异步页面。用 `src/stores/session.ts` 声明权限，并在业务操作入口复核。请同时覆盖管理员与访客路径，新增交互时在 `e2e/` 补充浏览器用例。

### 样式开发

应用布局从 `src/styles/shell.scss` 引入，概览页从 `src/pages/dashboard/dashboard.scss` 引入。页面通用样式保存在 `src/pages/shared/pages.scss`，通过 `<style scoped lang="scss" src="../shared/pages.scss">` 在各页面保持作用域隔离。各页面的局部样式使用 `<style scoped lang="scss">`。

断点和复用规则放在 `src/styles/_breakpoints.scss` 与 `src/styles/_mixins.scss`，通过 Sass 的 `@use` 按需引入。运行时主题继续使用 CSS 变量，第三方库和 `@mistora/ui` 的成品 CSS 从 `src/main.ts` 引入。

## 依赖兼容与许可

本仓库用 pnpm 对 Ant Design Vue 4.2.6 应用[无障碍补丁](./patches/ant-design-vue@4.2.6.patch)，修正下拉框的展开状态、弹层引用和分页选择器的名称。补丁遵循 [Ant Design Vue 的 MIT 许可](./patches/ant-design-vue.LICENSE)。升级 Ant Design Vue 时请复测下拉框，再决定是否移除补丁。

部署管理端时请保留构建目录下的 `third-party-licenses.md`，其中包含 [Ant Design Icons](https://github.com/ant-design/ant-design-icons/blob/master/LICENSE) 的 MIT 声明。

## License

本项目代码按 [MIT](./LICENSE) 许可。第三方依赖遵循各自的许可证。
