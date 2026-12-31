[简体中文](./README.md) | **English**

# Mistora Admin

Mistora Admin is a Vue 3 starter for admin dashboards. It comes with an overview dashboard, order and team management, role-based access, an adjustable frosted-glass theme, and a performance lab with 100,000 rows of data. Demo data is generated in the browser, so you can run it without an account, a backend, or any extra system compiler.

Vue 3 · TypeScript · Vite · Pinia · Vue Router · Ant Design Vue · Mistora UI · WebAssembly · MIT

[GitHub repository](https://github.com/answer-houjin-feng/mistora-admin) · [Mistora UI component library](https://github.com/answer-houjin-feng/mistora-ui) · [Report an issue](https://github.com/answer-houjin-feng/mistora-admin/issues)

![The Mistora Admin dashboard showing metric cards, a trend chart, orders by channel, and recent orders](./docs/preview.jpg)

## Where to start

| If you want to | Use | Next step |
| --- | --- | --- |
| Try the admin app locally | Mistora Admin (this repository) | Follow "Quick start" below |
| Build your own Vue 3 admin app from scratch | Mistora Admin (this repository) | Clone the repository, then pick a template under "Create your own project" |
| Add a glass theme or components to an existing Vue 3 and Ant Design Vue app | [Mistora UI](https://github.com/answer-houjin-feng/mistora-ui/blob/main/README.en.md) | Install `@mistora/ui` as described in its README |

The components in this app come from Mistora UI, a separate project. They're installed from npm with the rest of the dependencies, so you can clone and run either repository on its own.

## Quick start

You'll need Node.js 24. Clone the repository and start the dev server.

```sh
git clone https://github.com/answer-houjin-feng/mistora-admin.git
cd mistora-admin
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open `http://localhost:5173` in your browser. This is the only repository you need to clone to run the admin app.

Use `corepack pnpm` to install dependencies and run scripts. It picks up pnpm 10 from the `packageManager` field in `package.json`. If `pnpm -v` prints 10.x inside the repository, you can shorten `corepack pnpm` to `pnpm` in any command here. pnpm 11 ignores the current patch configuration, so please don't use it to install or run this project.

### Take a look around

The interface and demo data are in Simplified Chinese. The steps below include the on-screen labels to help you find your way.

1. On the dashboard (数据概览), select any of the four KPI cards to show that metric in the trend chart. Then select a channel in the legend of the channel chart (订单渠道) to filter the recent orders list (最近订单). The legend filter applies only to that list, and the dashboard export includes orders from every channel in the current period.
2. Press `⌘ K` or `Ctrl K` to open the command palette, type `orders`, and press `Enter` to go to order management (订单管理). From there you can search orders, open their details, or export the filtered results to CSV.
3. Click the account at the bottom of the sidebar and switch to the guest role (访客). Team management (成员管理), order status editing, and export all disappear. Switch back to admin (管理员) when you're done.
4. In appearance settings (外观设置), switch between light and dark mode, adjust the accent color, background blur, and opacity, or turn off the frosted-glass effect. Your preferences are stored in the browser and survive a reload.
5. In the performance lab (性能实验室), scroll to the end of the 100,000-row table, then compare the **end-to-end** time of JavaScript, a Web Worker, and WASM. The timing includes startup, data transfer, and loading overhead, so WASM may not come out ahead.

![Animated walkthrough of Mistora Admin that changes the date range, selects total orders to update the trend chart, filters recent orders by channel, switches to the dark theme, and opens an order's details directly by entering its number in the command palette](./docs/demo.webp)

*The walkthrough above was recorded in the actual Mistora Admin interface.*

## Create your own project

The repository includes a scaffolding script that generates a standalone project from your local checkout. It only needs Node.js 24. There's no separate CLI to install, and you can run it before installing this repository's dependencies.

Run these commands from the repository root to create the full admin app with every page.

```sh
node scripts/create-mistora.mjs ../my-admin
cd ../my-admin
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

If you only need order management, run the script from the repository root with `--template orders`. This generates a standalone orders app where you can filter orders, view details, update their status, and export to CSV.

```sh
node scripts/create-mistora.mjs ../my-shop --template orders
cd ../my-shop
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Give each project a new directory outside this repository. An existing empty directory works too. The script never overwrites existing files and stops with an error if the target already contains any. Run `node scripts/create-mistora.mjs --help` for full usage.

Each generated project comes with `pnpm-lock.yaml`, the patch in `patches/`, and its own `README.md` in Chinese. Install its dependencies with pnpm 10 as well.

The scaffolder is currently available only inside this repository and hasn't been published as a separate npm package. The rest of this guide describes the full admin app.

## Make it yours

These are the files you'll most likely touch first.

| Location | What it does |
| --- | --- |
| `src/router/navigation.ts`, `src/router/index.ts` | One config drives the menu, the command palette, and route guards. Pages are lazy-loaded. |
| `src/stores/session.ts` | Demo roles and permission rules. Real permissions must come from your server. Hiding menu items only changes the UI and doesn't protect data. |
| `src/stores/orders.ts`, `src/mock/orders.ts` | Local order data and status updates. Replace these with calls to your own read and write APIs. |
| `src/api/http.ts` | An optional Axios client with timeouts, cancellation, and a session refresh shared across concurrent requests. After a 401 and a successful refresh, it retries GET and HEAD requests once and never replays other methods. |
| `src/stores/theme.ts`, `src/utils/storage.ts` | Validates and saves theme preferences. The cache supports namespaces and expiry. Don't use it to store credentials. |
| `src/utils/export.ts` | CSV escaping, a guard prefix for values that spreadsheets could treat as formulas, and file downloads. |
| `src/utils/timing.ts` | Debounce and throttle with leading-edge calls, a maximum wait, cancel, and flush. |
| `src/compute/` | Worker lifecycle, cancellable sums of integer amounts, the WASM implementation, and fallback logic. |

The demo pages don't call `src/api/http.ts`. To connect a backend, wrap your queries with it and call them from `src/stores/orders.ts`.

```ts
import { createApiClient } from '@/api/http'
import type { Order } from '@/stores/orders'

const api = createApiClient({ baseURL: '/api' })
export function listOrders(signal: AbortSignal) {
  return api.request<Order[]>({ url: '/orders', signal })
}
```

During development, you can set up `server.proxy` in `vite.config.ts` to forward `/api` to your backend.

### Demo data and going to production

The app shows local demo data by default. Reloading the page resets the selected role and any changes to that data. The dashboard, the order list, and exports all share the same sample covering the last 180 days. Revenue counts completed orders only.

Before going live, add authentication, server-side authorization, persistence, and audit logging, and remove the demo role switcher.

## Component library

[Mistora UI](https://github.com/answer-houjin-feng/mistora-ui/blob/main/README.en.md) lives in its own repository and is published to npm as [`@mistora/ui`](https://www.npmjs.com/package/@mistora/ui). Go there for component docs, examples, and issues with the library itself.

This repository installs the library from npm and pins the version in `package.json` and `pnpm-lock.yaml`. Pages import components from `@mistora/ui`, `src/main.ts` loads `@mistora/ui/style.css`, and the catalog on the components page (组件中心) reads from `@mistora/ui/catalog`.

To upgrade, specify a published version with the command below, then run the checks in the next section.

```sh
corepack pnpm add --save-exact @mistora/ui@x.y.z
```

`@mistora/ui@0.2.4` already includes fixes for command palette search and form popups, so there's no extra library patch to apply and no need to clone the library repository. Keep the accessibility patch for `ant-design-vue@4.2.6`, which is covered under "Dependency patches and third-party licenses" below.

## Testing

Unit tests live in `tests/` and end-to-end tests in `e2e/`. Install Chromium before your first end-to-end run.

```sh
corepack pnpm test
corepack pnpm exec playwright install chromium
corepack pnpm test:e2e
```

If you already have Google Chrome, you can skip the browser download and run `PLAYWRIGHT_CHANNEL=chrome corepack pnpm test:e2e`.

Locally, `test:e2e` builds the app and then runs Playwright. CI runs `test:e2e:ci` after a separate `build` step so the app is built only once. End-to-end tests serve the production build on their own port, `4183`.

You can also run `corepack pnpm typecheck` for type checking and `corepack pnpm lint` for oxlint.

## Build and deploy

```sh
corepack pnpm build
corepack pnpm preview
```

`build` type-checks the project and writes the output to `dist/`. `preview` is an optional way to check that build locally. It needs an existing `dist/` and keeps running on port `4173` by default.

Deploy `dist/` to any static server. Routing uses hash mode and assets use relative paths. Allow same-origin Workers and `.wasm` files to load, and serve them with the correct MIME types, using `application/wasm` for `.wasm` files. If WASM is unavailable, the Worker runs the JavaScript version. If the Worker is unavailable too, the work falls back to the main thread.

### WebAssembly computation

The input is a `Uint32Array` of non-negative integer amounts in hundredths of a currency unit, with up to 2,097,152 values. The total is guaranteed to be a safe integer.

The repository ships both `src/compute/sum.wat` and the compiled binary. After editing the source, run `corepack pnpm wasm:build` to regenerate it. The `wabt` build tool stays out of the app bundle.

## Contributing

Found a bug or have an idea? Open an [issue](https://github.com/answer-houjin-feng/mistora-admin/issues) or send a pull request.

To add a page, follow these steps.

1. Put the page under `src/pages/`.
2. Declare its permission in `src/stores/session.ts`, and check that permission again wherever the action is performed.
3. Set the title and permission in `src/router/navigation.ts` and register the lazy-loaded page in `src/router/index.ts`. You can add a menu icon to `icons` in `src/layouts/AppShell.vue`.
4. Cover both the admin and guest paths. For new interactions, add browser tests in `e2e/`.

### Styling

App layout styles are imported from `src/styles/shell.scss`, and dashboard styles from `src/pages/dashboard/dashboard.scss`. Shared page styles live in `src/pages/shared/pages.scss`. Each page pulls them in with `<style scoped lang="scss" src="../shared/pages.scss">` to keep them scoped. Styles for a single page go in `<style scoped lang="scss">`.

Breakpoints are defined in `src/styles/_breakpoints.scss` and reusable rules in `src/styles/_mixins.scss`. Load either one where you need it with Sass `@use`. Runtime theming uses CSS variables. Prebuilt CSS from third-party libraries and `@mistora/ui` is imported in `src/main.ts`.

## Dependency patches and third-party licenses

This repository uses pnpm to apply an [accessibility patch](./patches/ant-design-vue@4.2.6.patch) to Ant Design Vue 4.2.6. It fixes the expanded state and popup references of select dropdowns, and the accessible name of the pagination size selector. The patch is covered by the [Ant Design Vue MIT license](./patches/ant-design-vue.LICENSE). When you upgrade Ant Design Vue, retest the dropdowns before deciding whether to drop the patch.

When you deploy the app, keep `third-party-licenses.md` in the build output. It includes the MIT notice for [Ant Design Icons](https://github.com/ant-design/ant-design-icons/blob/master/LICENSE).

## License

This project is released under the [MIT License](./LICENSE). Third-party dependencies are covered by their own licenses.
