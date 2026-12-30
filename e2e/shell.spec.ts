import { expect, test, type Page } from '@playwright/test'

async function waitForShell(page: Page) {
  await expect(page.getByRole('link', { name: '跳至主内容' })).toBeAttached()
}

async function openCommand(page: Page) {
  await waitForShell(page)
  await page.keyboard.press('Control+k')
  const search = page.getByRole('combobox', { name: '搜索指令' })
  await expect(search).toBeVisible()
  return search
}

test('命令中心覆盖全量订单、空结果、键盘选中、数量上限和详情深链', async ({ page }) => {
  await page.goto('/')
  const search = await openCommand(page)
  await expect(page.getByRole('option')).toHaveCount(80)
  await expect(page.getByRole('option', { name: /沈知遥/ })).toBeVisible()
  await expect(page.getByRole('option', { name: /陆星野/ })).toBeVisible()
  await expect(page.getByRole('option', { name: /许望舒/ })).toBeVisible()
  await search.fill('MS86230838')
  await expect(page.getByRole('option', { name: /MS86230838/ })).toBeVisible()
  await search.fill('MS86226539')
  const lastOrder = page.getByRole('option', { name: /MS86226539/ })
  await expect(lastOrder).toBeVisible()
  await search.press('ArrowDown')
  await search.press('Enter')
  await expect(page).toHaveURL(/orders\?id=MS86226539/)
  await expect(page.getByText('订单详情', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await openCommand(page)
  await page.getByRole('combobox', { name: '搜索指令' }).fill('没有这条指令xyz')
  await expect(page.getByText('没有找到匹配的页面、订单或成员。')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('combobox', { name: '搜索指令' })).toHaveCount(0)
})

test('命令中心保留页面入口，并继续按角色隐藏成员', async ({ page }) => {
  await page.goto('/')
  const search = await openCommand(page)
  await search.fill('订单管理')
  await search.press('Enter')
  await expect(page).toHaveURL(/#\/orders$/)
  await page.getByRole('button', { name: '切换演示角色' }).click()
  await page.getByRole('button', { name: /^访客/ }).click()
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox', { name: '搜索指令' }).fill('成员')
  await expect(page.getByText('没有找到匹配的页面、订单或成员。')).toBeVisible()
  await page.getByRole('combobox', { name: '搜索指令' }).fill('沈知遥')
  await expect(page.getByText('没有找到匹配的页面、订单或成员。')).toBeVisible()
})

test('首次异步加载命令中心时可 Esc 关闭，放行后重开聚焦搜索并恢复触发焦点', async ({ page }) => {
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  let markSeen!: () => void
  const seen = new Promise<void>(resolve => { markSeen = resolve })
  let first = true

  await page.route('**/assets/CommandCenter-*.js', async route => {
    if (!first) {
      await route.continue()
      return
    }
    first = false
    markSeen()
    await held
    await route.continue()
  })

  try {
    await page.goto('/')
    await waitForShell(page)
    const trigger = page.getByRole('button', { name: /搜索/ })
    await trigger.click()
    await seen
    await expect(page.getByRole('combobox', { name: '搜索指令' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    release()
    await trigger.click()
    const search = page.getByRole('combobox', { name: '搜索指令' })
    await expect(search).toBeVisible()
    await expect(search).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(search).toHaveCount(0)
    await expect(trigger).toBeFocused()
  } finally {
    release()
  }
})

test('跳至主内容对键盘可见可用，且不改写 hash 路由', async ({ page }) => {
  await page.goto('/#/orders')
  const skip = page.getByRole('link', { name: '跳至主内容' })
  await expect(skip).toBeAttached()
  await page.keyboard.press('Tab')
  await expect(skip).toBeFocused()
  await expect(skip).toBeVisible()
  await skip.press('Enter')
  await expect(page.locator('#mistora-main')).toBeFocused()
  await expect(page).toHaveURL(/#\/orders$/)
})

test('移动导航打开后困在抽屉内，Esc、遮罩和选链接都会关闭并恢复', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const openNav = page.getByRole('button', { name: '打开导航' })
  await openNav.click()
  const drawer = page.getByRole('dialog', { name: '侧边栏' })
  await expect(drawer).toBeFocused()
  await expect(page.locator('.mistora-main')).toHaveJSProperty('inert', true)
  await page.keyboard.press('Shift+Tab')
  await expect(drawer.locator(':focus')).toHaveCount(1)
  await page.keyboard.press('Tab')
  await expect(drawer.locator(':focus')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(openNav).toBeFocused()
  await expect(page.locator('.mistora-main')).toHaveJSProperty('inert', false)

  await openNav.click()
  await expect(page.locator('.mistora-skip-link')).toHaveJSProperty('inert', true)
  await page.locator('.mistora-drawer-scrim').click({ position: { x: 350, y: 400 } })
  await expect(openNav).toBeFocused()
  await expect(page.locator('.mistora-skip-link')).toHaveJSProperty('inert', false)

  await openNav.click()
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('combobox', { name: '搜索指令' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: '侧边栏' })).toHaveCount(0)
  await expect(openNav).toBeFocused()
  await expect(page.locator('.mistora-main')).toHaveJSProperty('inert', false)

  await openNav.click()
  await page.getByRole('link', { name: '订单管理' }).click()
  await expect(page.getByRole('heading', { name: '订单管理' })).toBeVisible()
  await expect(page.locator('.mistora-shell')).not.toHaveClass(/is-drawer-open/)

  await openNav.click()
  await expect(page.locator('.mistora-main')).toHaveJSProperty('inert', true)
  await page.setViewportSize({ width: 1280, height: 844 })
  await expect(page.locator('.mistora-shell')).not.toHaveClass(/is-drawer-open/)
  await expect(page.locator('.mistora-main')).toHaveJSProperty('inert', false)
  await expect(page.locator('.mistora-drawer-scrim')).toHaveCount(0)
})

test('Escape 关闭账号或通知浮层后焦点回到触发按钮', async ({ page }) => {
  await page.goto('/')
  const account = page.getByRole('button', { name: '切换演示角色' })
  await account.click()
  await expect(page.locator('#mistora-account-menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#mistora-account-menu')).toHaveCount(0)
  await expect(account).toBeFocused()

  const alerts = page.getByRole('button', { name: '通知' })
  await alerts.click()
  await expect(page.locator('#mistora-alerts-menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#mistora-alerts-menu')).toHaveCount(0)
  await expect(alerts).toBeFocused()
})
