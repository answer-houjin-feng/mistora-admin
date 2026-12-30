import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { appTitle } from '../src/app.config'

test('首页直接展示订单，并使用应用标题', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '订单管理', exact: true })).toBeVisible()
  await expect(page).toHaveTitle(`订单管理 · ${appTitle}`)
  await expect(page.getByRole('link', { name: `${appTitle}，返回首页` })).toBeVisible()
})

test('订单筛选、CSV 导出、详情深链与状态变更使用相同数据', async ({ page }) => {
  await page.goto('/')
  const details = page.getByRole('button', { name: /^查看订单详情 / })
  await expect(details.first()).toBeVisible()
  const id = (await details.first().getAttribute('aria-label'))!.split(' ').at(-1)!
  await page.getByPlaceholder('搜索订单编号、客户或商品').fill(id)
  await page.getByRole('button', { name: /查\s*询/ }).click()
  await expect(details).toHaveCount(1)
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出订单' }).click()
  const csv = await readFile(await (await downloading).path(), 'utf8')
  expect(csv.split('\r\n')).toHaveLength(2)
  expect(csv).toContain(id)
  await expect(page.locator('.ant-notification-notice')).toContainText('订单已导出')
  await details.click()
  await expect(page).toHaveURL(new RegExp(`\\?id=${id}`))
  await page.reload()
  await expect(page.getByText('订单详情', { exact: true })).toBeVisible()
  await page.getByRole('combobox', { name: '调整订单状态' }).press('ArrowDown')
  await page.locator('.ant-select-item-option').getByText('已取消').click()
  await page.getByRole('button', { name: '保存状态' }).click()
  await expect(page.getByRole('row').filter({ hasText: id })).toContainText('已取消')
  await expect(page.locator('.ant-notification-notice')).toContainText('订单状态已更新')
})

test('浅深色切换在刷新后保留', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '切换深色模式' }).click()
  await expect(page.locator('.mist-root')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('.mist-root')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: '切换浅色模式' }).click()
  await expect(page.locator('.mist-root')).toHaveAttribute('data-theme', 'light')
})

test('未知地址可以返回首页，窄屏不出现横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/#/missing-page')
  await expect(page.getByRole('heading', { name: '没有这个页面' })).toBeVisible()
  await page.getByRole('link', { name: '返回订单首页' }).click()
  await expect(page.getByRole('heading', { name: '订单管理', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(360)
})
