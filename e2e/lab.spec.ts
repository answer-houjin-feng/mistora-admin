import { expect, test } from '@playwright/test'
import { sampleCents } from '../src/pages/lab/sample'

const total = sampleCents.reduce((sum, amount) => sum + amount, 0) / 100
const expected = `合计 ${new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(total)}`

// 无头 Chrome 默认隐藏滚动条，会掩盖表头和表体横向滚动范围不同的问题。
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

function scrollContainer(row: Element) {
  for (let parent = row.parentElement; parent; parent = parent.parentElement) {
    if (parent.scrollHeight > parent.clientHeight && ['auto', 'scroll'].includes(getComputedStyle(parent).overflowY)) {
      return parent
    }
  }
  throw new Error('缺少虚拟滚动容器')
}

test('滚动条从表头下方开始，窄屏横向滚动后金额列仍与表头对齐', async ({ page }) => {
  await page.goto('/#/lab')
  const table = page.getByRole('table', { name: '虚拟表格' })
  const body = await table.locator('[data-virtual-row]').first().evaluateHandle(scrollContainer)
  const alignment = () => table.evaluate((table, viewport) => {
    const header = table.querySelector('[role="columnheader"]')!.closest('[role="row"]')!
    const headArea = header.closest('[role="rowgroup"]') ?? header
    const row = table.querySelector('[data-virtual-row]')!
    const amount = header.lastElementChild!.getBoundingClientRect()
    const value = row.lastElementChild!.getBoundingClientRect()
    return {
      gap: Math.round(viewport.getBoundingClientRect().top - headArea.getBoundingClientRect().bottom),
      offset: Math.round(amount.right - value.right),
    }
  }, body)
  await expect.poll(alignment).toEqual({ gap: 0, offset: 0 })

  await page.setViewportSize({ width: 390, height: 844 })
  // 在使用悬浮滚动条的系统上也覆盖占宽滚动条的布局。
  await page.addStyleTag({ content: `
    .virtual-host [role="rowgroup"] { scrollbar-color: auto; }
    .virtual-host [role="rowgroup"]::-webkit-scrollbar { width: 16px; height: 16px; }
  ` })
  const moved = await body.evaluate(viewport => {
    viewport.scrollTo(viewport.scrollWidth, viewport.clientHeight)
    return {
      gutter: viewport.offsetWidth - viewport.clientWidth,
      atRight: viewport.scrollLeft > 0 && viewport.scrollLeft === viewport.scrollWidth - viewport.clientWidth,
      down: viewport.scrollTop > 0,
    }
  })
  expect(moved).toEqual({ gutter: 16, atRight: true, down: true })
  await expect.poll(alignment).toEqual({ gap: 0, offset: 0 })
})

test('十万行只挂载可见窗口，滚动到底并筛选后仍正确定位', async ({ page }) => {
  await page.goto('/#/lab')
  const rows = page.locator('[data-virtual-row]')
  await expect(rows.first()).toContainText('LAB-000001')
  expect(await rows.count()).toBeLessThan(50)
  const body = await rows.first().evaluateHandle(scrollContainer)
  await body.evaluate(viewport => { viewport.scrollTop = viewport.scrollHeight })
  await expect(rows.last()).toContainText('LAB-100000')
  expect(await rows.count()).toBeLessThan(50)
  await page.getByPlaceholder('搜索编号、名称或区域').fill('LAB-042017')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('LAB-042017')
})

test('三个计算引擎独立完成且与参考值一致，WASM 只在运行时加载', async ({ page, context }) => {
  const wasmRequests: string[] = []
  context.on('request', request => {
    if (request.url().includes('.wasm')) wasmRequests.push(request.url())
  })
  await page.goto('/#/lab')
  const run = page.getByRole('button', { name: '运行全部' })
  await expect(run).toBeVisible()
  expect(wasmRequests).toHaveLength(0)
  await run.click()
  await expect(page.getByText(expected)).toHaveCount(3)
  await expect(page.getByText(/实际使用|计算失败/)).toHaveCount(0)
  expect(wasmRequests).toHaveLength(1)
})

test('WASM 资源失败时展示降级原因及正确结果，恢复后可以重新运行', async ({ page, context }) => {
  const binary = /\.wasm(?:\?|$)/
  await context.route(binary, route => route.fulfill({ status: 503 }))
  await page.goto('/#/lab')
  const run = page.getByRole('button', { name: '运行 WebAssembly' })
  await run.click()
  await expect(page.getByText(/实际使用 Worker.*503/)).toBeVisible()
  await expect(page.getByText(expected)).toBeVisible()
  await context.unroute(binary)
  await run.click()
  await expect(page.getByText(/实际使用|计算失败/)).toHaveCount(0)
  await expect(page.getByText(expected)).toBeVisible()
})

test('取消正在加载的 WASM 不触发降级，下一轮计算不受影响', async ({ page, context }) => {
  const binary = /\.wasm(?:\?|$)/
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  // 只阻塞第一次读取；实际取消请求的是业务代码的 worker.terminate()。
  await context.route(binary, () => pending, { times: 1 })
  try {
    await page.goto('/#/lab')
    const requested = context.waitForEvent('request', request => binary.test(request.url()))
    await page.getByRole('button', { name: '运行 WebAssembly' }).click()
    await requested
    await page.getByRole('button', { name: '取消计算' }).click()
    await expect(page.getByText('已取消', { exact: true })).toBeVisible()
  } finally {
    release()
  }
  await page.getByRole('button', { name: '运行 WebAssembly' }).click()
  await expect(page.getByText(expected)).toBeVisible()
  await expect(page.getByText(/实际使用|计算失败/)).toHaveCount(0)
})
