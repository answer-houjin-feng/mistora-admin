import { readFile } from 'node:fs/promises'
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
  await expect(page.locator('.dashboard-chart-tooltip')).toContainText('¥')
  await expect(page.locator('.dashboard-trend-scope')).toContainText('每 3 天一段')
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

test('指标卡片支持点击和键盘选择，并联动趋势图', async ({ page }) => {
  await page.goto('/')
  const cards = page.locator('.dashboard-kpi')
  const card = (name: string) => page.locator('.dashboard-kpis').getByRole('button', { name: new RegExp(`^${name}`) })
  const title = page.locator('#dashboard-trend-title')
  const legend = page.locator('.dashboard-trend-key')
  const ticks = page.locator('.dashboard-plot-ticks')
  const tooltip = page.locator('.dashboard-chart-tooltip')
  const summary = page.locator('.dashboard-trend-summary')

  await expect(cards).toHaveCount(4)
  await expect(card('成交金额')).toHaveAttribute('aria-pressed', 'true')
  await expect(title).toHaveText('成交趋势')
  await expect(ticks).toContainText('万')
  await expect(summary).toContainText('平均每单')
  const [lead, other] = await Promise.all([cards.nth(0).boundingBox(), cards.nth(1).boundingBox()])
  expect(lead!.width).toBeGreaterThan(other!.width)

  await card('订单总量').click()
  await expect(card('订单总量')).toHaveAttribute('aria-pressed', 'true')
  await expect(card('成交金额')).toHaveAttribute('aria-pressed', 'false')
  await expect(title).toHaveText('订单趋势')
  await expect(legend).toContainText('本期订单量')
  await expect(legend).toContainText('上期订单量')
  await expect(ticks).not.toContainText('万')
  await expect(summary).toContainText('待跟进订单')
  const ordersChart = page.getByRole('group', { name: /订单趋势图.*方向键/ })
  await ordersChart.hover()
  await expect(tooltip).toContainText('订单量')
  await expect(tooltip).toContainText('笔')

  await card('下单客户').press('Enter')
  await expect(card('下单客户')).toHaveAttribute('aria-pressed', 'true')
  await expect(title).toHaveText('客户趋势')
  await expect(page.locator('.dashboard-trend-scope')).toContainText('去重')
  await page.getByRole('group', { name: /客户趋势图.*方向键/ }).press('ArrowRight')
  await expect(tooltip).toContainText('下单客户')
  await expect(tooltip).toContainText('位')

  await card('下单转化率').press('Space')
  await expect(card('下单转化率')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.dashboard-kpi[aria-pressed="true"]')).toHaveCount(1)
  await expect(title).toHaveText('转化率趋势')
  await expect(ticks).toContainText('%')
  await page.getByRole('group', { name: /转化率趋势图.*方向键/ }).press('End')
  await expect(tooltip).toContainText('转化率')
  await expect(tooltip).toContainText('%')

  const insight = page.locator('.dashboard-insight')
  await expect(insight).toHaveText(/^近 7 天[^。；]+。[^。；]+。$/)
  await page.locator('[aria-controls="dashboard-ranges"]').click()
  await page.getByRole('button', { name: '近 90 天', exact: true }).click()
  await expect(insight).toContainText('近 90 天')
  await expect(card('下单转化率')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.dashboard-trend-scope')).toContainText('每 6 天一段')
  await expect(page.locator('.dashboard-trend-scope')).toContainText('加权')
  await expect(page.locator('.dashboard-plot-labels span')).toHaveCount(15)
})

test('渠道筛选最近订单并可清除，导出仍为周期内全部订单', async ({ page }) => {
  await page.goto('/')
  const rows = page.locator('.dashboard-table tbody tr')
  const ids = () => rows.locator('.dashboard-order-id').allTextContents()
  await expect(rows).toHaveCount(5)
  const initial = await ids()

  const channel = page.getByRole('button', { name: /^线下门店 .*%/ })
  await channel.click()
  const filter = page.locator('.dashboard-filter')
  await expect(filter).toContainText('线下门店')
  await expect(filter).toContainText('导出仍包含')
  await expect(page.locator('.dashboard-donut-center')).toContainText('线下门店')
  await expect(page.locator('.dashboard-channel-foot')).toContainText('221')
  const viewAll = page.locator('.dashboard-view-all')
  await expect(viewAll).toHaveText('查看全部渠道订单')
  await expect(viewAll).toHaveAttribute('href', /#\/orders$/)
  await expect(rows).toHaveCount(5)
  const filtered = (await ids()).map(id => id.replace('#', '').trim())

  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出订单' }).click()
  const csv = await readFile(await (await downloading).path(), 'utf8')
  const exported = csv.split('\r\n').slice(1).map(line => line.slice(1, -1).split('","'))
  expect(exported).toHaveLength(221)
  expect(new Set(exported.map(cells => cells[5])).size).toBe(4)
  expect(filtered).toEqual(exported.filter(cells => cells[5] === '线下门店').slice(0, 5).map(cells => cells[0]))

  await filter.getByRole('button', { name: '清除筛选' }).click()
  await expect(filter).toHaveCount(0)
  await expect(channel).toHaveAttribute('aria-pressed', 'false')
  await expect(channel).toBeFocused()
  await expect(page.locator('.dashboard-donut-center')).toContainText('订单总量')
  await expect(viewAll).toHaveText('查看全部')
  expect(await ids()).toEqual(initial)

  await channel.click()
  await channel.click()
  await expect(filter).toHaveCount(0)

  await channel.click()
  await rows.first().locator('.dashboard-order-link').click()
  await expect(page).toHaveURL(new RegExp(`orders\\?id=${filtered[0]}`))
  await expect(page.getByText('订单详情', { exact: true })).toBeVisible()
})

test('访客可切换指标和筛选渠道，但没有导出入口', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '切换演示角色' }).click()
  await page.getByRole('button', { name: /^访客/ }).click()
  await page.locator('.dashboard-kpi').nth(1).click()
  await expect(page.locator('#dashboard-trend-title')).toHaveText('订单趋势')
  await page.getByRole('button', { name: /^官方网站 .*%/ }).click()
  await expect(page.locator('.dashboard-filter')).toContainText('官方网站')
  await expect(page.locator('.dashboard-filter')).not.toContainText('导出')
  await expect(page.getByRole('button', { name: '导出订单' })).toHaveCount(0)
})

test('桌面首屏可见最近订单，折叠侧栏、深色与窄屏下布局完整', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.locator('.dashboard-table tbody tr').first()).toBeInViewport()
  await expect(page.locator('.dashboard-series.is-previous')).not.toHaveCSS('stroke-dasharray', 'none')

  const fits = () => page.evaluate(() => ({
    page: document.documentElement.scrollWidth <= window.innerWidth,
    values: [...document.querySelectorAll('.dashboard-kpi-value')].every(item => {
      const box = item.getBoundingClientRect()
      const outer = item.closest('.dashboard-kpi')!.getBoundingClientRect()
      return item.scrollWidth <= item.clientWidth && box.right <= outer.right
    }),
  }))

  await page.getByRole('button', { name: '折叠导航' }).click()
  await page.getByRole('button', { name: '切换深色模式' }).click()
  await expect(page.locator('.mist-root')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('.ridge-moon')).toBeVisible()
  await expect(page.locator('.ridge-sun')).toBeHidden()
  await page.getByRole('button', { name: /^微信小程序 .*%/ }).click()
  for (const width of [1440, 1024, 841, 768, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(fits, { message: `视口宽度：${width}` }).toEqual({ page: true, values: true })
    await expect(page.getByRole('button', { name: '清除筛选' })).toBeVisible()
  }
})

test('关闭磨砂玻璃并减少动态效果后卡片为实色且无动画', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#/settings')
  await page.getByRole('switch', { name: '磨砂玻璃' }).click()
  await expect(page.locator('.mist-root')).toHaveAttribute('data-glass', 'false')
  await page.evaluate(() => { window.location.hash = '/' })
  const card = page.locator('.dashboard-kpi').nth(1)
  await expect(card).toHaveCSS('backdrop-filter', 'none')
  await expect(card).toHaveCSS('background-color', 'rgb(248, 250, 255)')
  await card.click()
  await expect(page.locator('.dashboard-trend-svg')).toHaveCSS('animation-name', 'none')
})

test('各指标使用独立色调，趋势图颜色与所选卡片一致', async ({ page }) => {
  await page.goto('/')
  const cards = page.locator('.dashboard-kpi')
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') await page.getByRole('button', { name: '切换深色模式' }).click()
    const colors = new Set<string>()
    for (const index of [1, 2, 3]) {
      const card = cards.nth(index)
      await card.click()
      const color = await card.locator('.dashboard-spark-line').evaluate(line => getComputedStyle(line).stroke)
      await expect(card.locator('.dashboard-kpi-icon')).toHaveCSS('color', color)
      await expect.poll(() => page.locator('.trend-stop-a').first().evaluate(stop => getComputedStyle(stop).stopColor)).toBe(color)
      colors.add(color)
    }
    expect(colors.size).toBe(3)
  }
  await cards.first().focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(cards.first()).toBeFocused()
  await expect(cards.first()).toHaveCSS('outline-style', 'solid')
})

test('小屏主卡通栏、其余三张并排，首屏可见趋势图', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const cards = page.locator('.dashboard-kpi')
  await expect(page.locator('.dashboard-plot')).toBeInViewport({ ratio: .9 })

  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 844 })
    const layout = await cards.evaluateAll(items => items.map(item => {
      const { top, width, height } = item.getBoundingClientRect()
      const value = item.querySelector('.dashboard-kpi-value')!
      const delta = item.querySelector('.dashboard-delta')!.getBoundingClientRect()
      return {
        top: Math.round(top), width, height,
        font: parseFloat(getComputedStyle(value).fontSize),
        deltaFits: delta.right <= item.getBoundingClientRect().right,
      }
    }))
    const [lead, ...rest] = layout
    expect(new Set(rest.map(item => item.top)).size).toBe(1)
    expect(rest[0].top).toBeGreaterThan(lead.top)
    expect(lead.width).toBeGreaterThan(rest[0].width * 3)
    expect(lead.font).toBeGreaterThanOrEqual(24)
    for (const item of rest) {
      expect(item.height).toBeGreaterThanOrEqual(44)
      expect(item.width).toBeGreaterThanOrEqual(44)
      expect(item.font).toBeGreaterThanOrEqual(18)
      expect(item.deltaFits).toBe(true)
    }
  }

  const card = cards.nth(3)
  await expect(card.locator('.dashboard-spark')).toBeHidden()
  await expect(card.locator('.dashboard-kpi-icon')).toBeHidden()
  await expect(card.locator('.dashboard-delta')).toBeVisible()
  await card.click()
  await expect(card).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#dashboard-trend-title')).toHaveText('转化率趋势')
})
