**简体中文** | [English](./README.en.md)

# Mistora Admin

Mistora Admin 是一个基于 Vue 3 的管理后台模板，包含经营概览、订单管理、成员管理、角色权限、可调节的磨砂玻璃主题，以及一个使用十万行数据的性能实验室。演示数据在浏览器本地生成，运行时不需要账号、后端或额外的系统编译器。

Vue 3 · TypeScript · Vite · Pinia · Vue Router · Ant Design Vue · Mistora UI · WebAssembly · MIT

[GitHub 仓库](https://github.com/answer-houjin-feng/mistora-admin) · [Mistora UI 组件库](https://github.com/answer-houjin-feng/mistora-ui) · [问题反馈](https://github.com/answer-houjin-feng/mistora-admin/issues)

![Mistora Admin 经营概览页面，展示指标卡片、趋势图、订单渠道分布和最近订单](./docs/preview.jpg)

## 选择起点

| 你的目标 | 使用 | 下一步 |
| --- | --- | --- |
| 先在本地看看管理端的效果 | Mistora Admin（本仓库） | 按下方「快速开始」运行 |
| 从零搭建自己的 Vue 3 管理后台 | Mistora Admin（本仓库） | 克隆仓库后，按「创建自己的项目」选择模板生成 |
| 给已有的 Vue 3 和 Ant Design Vue 项目加上玻璃主题或组件 | [Mistora UI](https://github.com/answer-houjin-feng/mistora-ui) | 按组件库 README 安装 `@mistora/ui` |

本仓库的界面组件来自独立维护的 Mistora UI，安装依赖时会从 npm 获取。两个仓库可以各自单独克隆和运行。

## 快速开始

准备好 Node.js 24，然后克隆仓库并启动开发服务器。

```sh
git clone https://github.com/answer-houjin-feng/mistora-admin.git
cd mistora-admin
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

在浏览器中打开 `http://localhost:5173`。运行管理端只需要克隆这一个仓库。

安装依赖和运行脚本时请使用 `corepack pnpm`，它会按 `package.json` 中 `packageManager` 字段的配置选用 pnpm 10。如果在仓库目录下执行 `pnpm -v` 显示的是 10.x，也可以把本文命令中的 `corepack pnpm` 简写为 `pnpm`。pnpm 11 会忽略现有的补丁配置，请不要用它安装依赖或运行本仓库。

### 上手体验

1. 在首页「数据概览」点击四张指标卡片中的任意一张，趋势图会切换到对应的指标。再点击「订单渠道」图例中的某个渠道，按渠道筛选「最近订单」。图例筛选只作用于「最近订单」列表，首页的「导出订单」会包含当前周期内所有渠道的订单。
2. 按 `⌘ K` 或 `Ctrl K` 打开命令中心，用键盘进入「订单管理」。在这里搜索订单、打开详情，或把筛选结果导出为 CSV。
3. 点击侧栏底部的账号，切换到「访客」，可以看到「成员管理」、订单状态修改和导出入口都被隐藏。体验完后切回「管理员」。
4. 在「外观设置」中切换明暗模式，调节强调色、背景模糊和不透明度，也可以关闭磨砂玻璃效果。这些偏好保存在本机浏览器中，刷新后仍然保留。
5. 在「性能实验室」把十万行数据滚动到末尾，再比较 JavaScript、Worker 和 WASM 的**端到端**耗时。计时包含启动、数据传输和加载开销，因此 WASM 不一定更快。

![Mistora Admin 操作演示动图，依次展示切换统计周期、选择订单总量查看趋势、按渠道筛选最近订单、切换到深色主题，以及在命令中心输入订单号直接打开订单详情](./docs/demo.webp)

*上图是在 Mistora Admin 实际界面中录制的操作演示。*

## 创建自己的项目

仓库自带一个脚手架脚本，可以从当前检出的代码生成一个独立的新项目。脚本只需要 Node.js 24，不必安装单独的 CLI，也不必先安装本仓库的依赖。

在仓库根目录运行下面的命令，默认生成包含全部页面的完整管理端。

```sh
node scripts/create-mistora.mjs ../my-admin
cd ../my-admin
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

如果只需要订单功能，同样在仓库根目录运行脚本并加上 `--template orders`，即可生成一个独立的订单管理应用。它支持筛选订单、查看详情、修改状态和导出 CSV。

```sh
node scripts/create-mistora.mjs ../my-shop --template orders
cd ../my-shop
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

请为每个项目指定一个位于本仓库之外的新目录，已经存在的空目录也可以使用。脚本不会覆盖已有文件，目标位置已有文件时会停止并报错。运行 `node scripts/create-mistora.mjs --help` 可以查看完整用法。

生成的项目带有 `pnpm-lock.yaml`、`patches/` 中的补丁和自己的 `README.md`，依赖同样使用 pnpm 10 安装。

脚手架目前只随本仓库提供，没有发布为独立的 npm 包。本文其余部分以完整管理端为准。

## 接入业务

下表列出了改造时最常接触的文件。

| 位置 | 用途 |
| --- | --- |
| `src/router/navigation.ts`、`src/router/index.ts` | 菜单、命令中心和路由权限共用同一份配置，业务页面按需加载。 |
| `src/stores/session.ts` | 演示角色和权限策略。真实权限必须来自服务端，隐藏菜单只控制界面展示，无法保护数据。 |
| `src/stores/orders.ts`、`src/mock/orders.ts` | 本地订单数据和状态操作，可以替换为自己的查询和写入接口。 |
| `src/api/http.ts` | 可选的 Axios 客户端，支持请求超时、取消和并发请求共享的会话续期。收到 401 并完成续期后，只对 GET 和 HEAD 请求重试一次。 |
| `src/stores/theme.ts`、`src/utils/storage.ts` | 校验并保存主题偏好。缓存支持命名空间和过期时间，请勿用来保存凭证。 |
| `src/utils/export.ts` | CSV 转义、为可能被当作公式的内容添加前缀，以及文件下载。 |
| `src/utils/timing.ts` | 防抖与节流，支持立即执行、最长等待、取消和立即刷新。 |
| `src/compute/` | Worker 生命周期管理、可取消的整数金额汇总、WASM 实现和降级策略。 |

演示页面没有调用 `src/api/http.ts`。接入后端时，可以先用它封装查询函数，再在 `src/stores/orders.ts` 中调用。

```ts
import { createApiClient } from '@/api/http'
import type { Order } from '@/stores/orders'

const api = createApiClient({ baseURL: '/api' })
export function listOrders(signal: AbortSignal) {
  return api.request<Order[]>({ url: '/orders', signal })
}
```

开发阶段可以在 `vite.config.ts` 中配置 `server.proxy`，把 `/api` 转发到你的后端。

### 演示数据与上线前准备

应用默认展示本地演示数据，刷新页面会重置角色和对业务数据的修改。首页报表、订单列表和导出共用最近 180 天的样本，成交金额只统计已完成的订单。

上线前请接入登录、服务端授权、数据持久化和审计，并移除演示用的角色切换入口。

## 组件库

[Mistora UI](https://github.com/answer-houjin-feng/mistora-ui) 在独立仓库中维护，以 [`@mistora/ui`](https://www.npmjs.com/package/@mistora/ui) 发布到 npm。组件文档、示例和组件库本身的问题反馈都在该仓库。

本仓库从 npm 安装组件库，版本固定在 `package.json` 和 `pnpm-lock.yaml` 中。业务页面从 `@mistora/ui` 导入组件，`src/main.ts` 加载 `@mistora/ui/style.css`，「组件中心」的组件目录从 `@mistora/ui/catalog` 读取。

升级时用下面的命令指定一个已发布的版本，然后运行下一节的检查。

```sh
corepack pnpm add --save-exact @mistora/ui@x.y.z
```

`@mistora/ui@0.2.3` 已包含命令中心检索和表单浮层的修复，不需要额外的组件库补丁，也不需要克隆组件库仓库。请保留 `ant-design-vue@4.2.6` 的无障碍补丁，详见下文「依赖补丁与第三方许可」。

## 测试与检查

单元测试位于 `tests/`，端到端测试位于 `e2e/`。首次运行端到端测试前需要安装 Chromium。

```sh
corepack pnpm test
corepack pnpm exec playwright install chromium
corepack pnpm test:e2e
```

本机已安装 Google Chrome 时，可以跳过浏览器下载，改用 `PLAYWRIGHT_CHANNEL=chrome corepack pnpm test:e2e`。

本地的 `test:e2e` 会先自动构建，再运行 Playwright。CI 在单独的 `build` 步骤之后执行 `test:e2e:ci`，避免重复构建。端到端测试会在独立端口 `4183` 上启动生产预览。

另外可以用 `corepack pnpm typecheck` 检查类型，用 `corepack pnpm lint` 运行 oxlint。

## 构建与部署

```sh
corepack pnpm build
corepack pnpm preview
```

`build` 会先做类型检查，再输出到 `dist/`。`preview` 是可选步骤，用于在本地查看生产构建。它需要已有的 `dist/`，默认占用端口 `4173` 并持续运行。

把 `dist/` 部署到静态服务器即可。路由使用 hash 模式，资源使用相对路径。请允许加载同源的 Worker 和 `.wasm` 文件，并配置正确的 MIME 类型，其中 `.wasm` 使用 `application/wasm`。WASM 不可用时由 Worker 执行 JavaScript，Worker 也不可用时退回主线程。

### WebAssembly 计算

计算输入是存放在 `Uint32Array` 中的非负整数金额，单位为分，最多 2,097,152 项，汇总结果保证在安全整数范围内。

仓库同时提供 `src/compute/sum.wat` 和对应的二进制文件。修改源码后运行 `corepack pnpm wasm:build` 重新生成。构建工具 `wabt` 不会进入业务包。

## 参与开发

发现问题或有改进建议时，可以在 [Issues](https://github.com/answer-houjin-feng/mistora-admin/issues) 中反馈，也可以直接提交 Pull Request。

新增页面时按下面的步骤操作。

1. 把页面放在 `src/pages/` 下。
2. 在 `src/stores/session.ts` 中声明所需权限，并在业务操作入口再次校验。
3. 在 `src/router/navigation.ts` 中配置名称和权限，在 `src/router/index.ts` 中注册异步页面。菜单图标可以在 `src/layouts/AppShell.vue` 的 `icons` 中补充。
4. 同时覆盖管理员和访客两条路径。新增交互时，在 `e2e/` 中补充浏览器用例。

### 样式开发

应用布局样式从 `src/styles/shell.scss` 引入，概览页样式从 `src/pages/dashboard/dashboard.scss` 引入。页面通用样式保存在 `src/pages/shared/pages.scss`，各页面通过 `<style scoped lang="scss" src="../shared/pages.scss">` 引入，以保持作用域隔离。页面自身的局部样式写在 `<style scoped lang="scss">` 中。

断点和复用规则分别放在 `src/styles/_breakpoints.scss` 和 `src/styles/_mixins.scss`，通过 Sass 的 `@use` 按需引入。运行时主题使用 CSS 变量，第三方库和 `@mistora/ui` 编译好的 CSS 从 `src/main.ts` 引入。

## 依赖补丁与第三方许可

本仓库通过 pnpm 为 Ant Design Vue 4.2.6 应用[无障碍补丁](./patches/ant-design-vue@4.2.6.patch)，修正下拉框的展开状态、弹层引用和分页选择器的名称。补丁遵循 [Ant Design Vue 的 MIT 许可](./patches/ant-design-vue.LICENSE)。升级 Ant Design Vue 时请重新测试下拉框，再决定是否移除补丁。

部署管理端时，请保留构建目录下的 `third-party-licenses.md`，其中包含 [Ant Design Icons](https://github.com/ant-design/ant-design-icons/blob/master/LICENSE) 的 MIT 声明。

## 许可证

本项目代码采用 [MIT 许可证](./LICENSE)。第三方依赖遵循各自的许可证。
