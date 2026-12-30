import { expect, test } from '@playwright/test'

test('窄屏导出后通知仍在且不挡住打开导航', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: '导出订单' }).click()
  const notice = page.locator('.ant-notification-notice')
  await expect(notice).toBeVisible()
  await expect(notice).toContainText('订单已导出')
  await page.getByRole('button', { name: '打开导航' }).click()
  await expect(page.getByRole('dialog', { name: '侧边栏' })).toBeVisible()
  await expect(notice).toBeVisible()
  await notice.locator('.ant-notification-notice-close').click()
  await expect(notice).toHaveCount(0)
  await page.setViewportSize({ width: 1280, height: 844 })
  await expect(page.locator('.ant-notification-notice')).toHaveCount(0)
})

test('首页导出成功只走通知中心，不再叠加页面 toast', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '导出订单' }).click()
  await expect(page.getByText('订单已导出')).toBeVisible()
  await expect(page.locator('.dashboard-toast')).toHaveCount(0)
  await page.getByRole('button', { name: /通知/ }).click()
  await expect(page.locator('#mistora-alerts-menu')).toContainText('订单已导出')
})

test('切换报表周期、渠道明细与趋势图键盘查看', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /近 7 天/ }).click()
  await page.getByRole('button', { name: '近 30 天', exact: true }).click()
  await expect(page.locator('[aria-controls="dashboard-ranges"]')).toContainText('近 30 天')
  const channel = page.getByRole('button', { name: /^官方网站 .*%/ })
  await channel.click()
  await expect(channel).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.dashboard-donut-center')).toContainText('官方网站')
  await page.getByRole('group', { name: /成交趋势图/ }).press('ArrowRight')
  await expect(page.locator('.dashboard-chart-tooltip')).toContainText('本期')
})

test('切换到访客：离开成员管理、阻止深链访问，并同步命令与操作权限', async ({ page }) => {
  await page.goto('/#/team')
  await page.getByRole('button', { name: '切换演示角色' }).click()
  await page.getByRole('button', { name: /^访客/ }).click()
  await expect(page).toHaveURL(/#\/$/)
  await expect(page.getByRole('link', { name: '成员管理' })).toHaveCount(0)
  await page.evaluate(() => { window.location.hash = '/team' })
  await expect(page).toHaveURL(/#\/$/)
  await page.keyboard.press('Control+k')
  const search = page.getByRole('combobox', { name: '搜索指令' })
  await search.fill('成员')
  await expect(page.getByText('没有找到匹配的页面、订单或成员。')).toBeVisible()
  await search.fill('订单')
  await search.press('Enter')
  await expect(page).toHaveURL(/#\/orders$/)
  await expect(page.getByRole('button', { name: '导出订单' })).toHaveCount(0)
  await page.getByRole('button', { name: /^查看订单详情 / }).first().click()
  await expect(page.getByText('订单详情', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: '保存状态' })).toHaveCount(0)
})

test('窄屏导航可展开，表格横向滚动限制在卡片内', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '经营概览' })).toBeVisible()
  for (const title of ['订单管理', '成员管理', '组件中心', '性能实验室', '外观设置']) {
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390)
    await page.getByRole('button', { name: '打开导航' }).click()
    await page.getByRole('link', { name: title }).click()
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
  }
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390)
})

test('九十天报表在窄卡片中不截断金额，日期刻度不重叠', async ({ page }) => {
  await page.goto('/')
  await page.locator('[aria-controls="dashboard-ranges"]').click()
  await page.getByRole('button', { name: '近 90 天', exact: true }).click()
  await expect(page.locator('#dashboard-ranges')).toHaveCount(0)
  for (const width of [320, 390, 681, 841, 971, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => page.evaluate(() => {
      const amounts = [...document.querySelectorAll('.dashboard-kpi-value')]
      const ticks = [...document.querySelectorAll('.dashboard-plot-labels span')]
        .map(element => element.getBoundingClientRect()).filter(rect => rect.width > 0)
      return {
        count: amounts.length,
        overflow: amounts.filter(item => item.scrollWidth > item.clientWidth).map(item => ({
          amount: item.textContent, width: item.clientWidth, required: item.scrollWidth, font: getComputedStyle(item).font,
        })),
        legible: ticks.length > 1 && ticks.every((tick, index) => index === 0 || tick.left >= ticks[index - 1].right),
      }
    }), { message: `视口宽度：${width}` }).toEqual({ count: 4, overflow: [], legible: true })
  }
  await page.setViewportSize({ width: 320, height: 900 })
  await page.addStyleTag({ content: '.dashboard-kpi-value { font-family: monospace }' })
  await expect.poll(() => page.locator('.dashboard-kpi-value').evaluateAll(items =>
    items.map(item => item.scrollWidth <= item.clientWidth),
  )).toEqual([true, true, true, true])
})
