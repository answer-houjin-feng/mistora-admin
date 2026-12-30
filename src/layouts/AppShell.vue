<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Bell, ChevronsUpDown, CircleHelp, Command, Component, FlaskConical, LayoutDashboard, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Settings, ShoppingBag, Sun, Users, X, Check } from '@lucide/vue'
import { Notification } from '@mistora/ui'
import { navigation } from '@/router/navigation'
import { useNoticeStore } from '@/stores/notices'
import { useSessionStore } from '@/stores/session'
import { useThemeStore } from '@/stores/theme'

const CommandCenter = defineAsyncComponent(() => import('./CommandCenter.vue'))
const MOBILE_NAV_QUERY = '(max-width: 840px)'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const theme = useThemeStore()
const notices = useNoticeStore()
const collapsed = ref(false)
const mobileOpen = ref(false)
const commandOpen = ref(false)
const commandMounted = ref(false)
const openMenu = ref<'account' | 'alerts' | null>(null)
const sidebar = ref<HTMLElement>()
const menuButton = ref<HTMLButtonElement>()
const accountButton = ref<HTMLButtonElement>()
const alertsButton = ref<HTMLButtonElement>()
const logoUrl = `${import.meta.env.BASE_URL}brand.svg`
const compactViewport = ref(false)
let commandReturnFocus: HTMLElement | null = null
let mobileReturnFocus: HTMLElement | null = null
let mobileMedia: MediaQueryList | undefined
let commandFocusTicket = 0
let mobileFocusTicket = 0

if (typeof window !== 'undefined') {
  mobileMedia = window.matchMedia(MOBILE_NAV_QUERY)
  compactViewport.value = mobileMedia.matches
}

const icons = {
  '/': LayoutDashboard,
  '/orders': ShoppingBag,
  '/team': Users,
  '/lab': FlaskConical,
  '/components': Component,
  '/settings': Settings,
} as Record<string, typeof LayoutDashboard>

const visibleNavigation = computed(() => navigation.filter(item => session.can(item.permission)))
const groups = computed(() => {
  const grouped = new Map<string, typeof visibleNavigation.value>()
  for (const item of visibleNavigation.value) {
    const group = grouped.get(item.group)
    if (group) group.push(item)
    else grouped.set(item.group, [item])
  }
  return [...grouped]
})
const currentPage = computed(() => route.meta.title ?? '数据概览')
const unreadCount = computed(() => notices.unreadCount)
const noticePlacement = computed(() => compactViewport.value ? 'bottomRight' : 'topRight')

function menuTrigger(menu: NonNullable<typeof openMenu.value>) {
  return menu === 'account' ? accountButton.value : alertsButton.value
}

function closeMenu(restore = true) {
  const menu = openMenu.value
  if (!menu) return
  openMenu.value = null
  if (restore) void nextTick(() => restoreFocus(menuTrigger(menu) ?? null))
}

function toggleMenu(menu: NonNullable<typeof openMenu.value>) {
  if (openMenu.value === menu) closeMenu()
  else openMenu.value = menu
}

function changeRole(role: 'admin' | 'viewer') {
  session.setRole(role)
  closeMenu()
}

function focusableIn(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter(element => element.getClientRects().length > 0)
}

function restoreFocus(target: HTMLElement | null) {
  if (target?.isConnected) target.focus({ preventScroll: true })
}

function skipToMain(event: MouseEvent) {
  event.preventDefault()
  const main = document.getElementById('mistora-main')
  if (!(main instanceof HTMLElement)) return
  main.focus({ preventScroll: true })
  main.scrollIntoView({ block: 'start' })
}

function closeMobileNav(restore = true) {
  if (!mobileOpen.value) return
  mobileFocusTicket += 1
  mobileOpen.value = false
  const target = mobileReturnFocus
  mobileReturnFocus = null
  if (restore) void nextTick(() => restoreFocus(target ?? menuButton.value ?? null))
}

function focusMobileDrawer() {
  const ticket = ++mobileFocusTicket
  const attempt = (left: number) => {
    if (ticket !== mobileFocusTicket || !mobileOpen.value) return
    const drawer = sidebar.value
    if (!drawer) return
    drawer.focus({ preventScroll: true })
    if (document.activeElement !== drawer && left > 0) requestAnimationFrame(() => attempt(left - 1))
  }
  void nextTick(() => attempt(8))
}

function openMobileNav() {
  closeMenu(false)
  mobileReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : menuButton.value ?? null
  mobileOpen.value = true
  focusMobileDrawer()
}

function restoreCommandFocus() {
  const ticket = ++commandFocusTicket
  const target = commandReturnFocus
  commandReturnFocus = null
  const apply = () => {
    if (ticket !== commandFocusTicket || commandOpen.value) return
    restoreFocus(target)
  }
  void nextTick(() => {
    apply()
    requestAnimationFrame(apply)
  })
}

function showCommand() {
  closeMenu(false)
  if (mobileOpen.value) {
    closeMobileNav(false)
    commandReturnFocus = menuButton.value ?? null
  } else if (!commandOpen.value) {
    const active = document.activeElement
    commandReturnFocus = active instanceof HTMLElement && active !== document.body ? active : null
  }
  commandFocusTicket += 1
  commandMounted.value = true
  commandOpen.value = true
}

function closeCommand() {
  if (!commandOpen.value) return
  commandOpen.value = false
}

function openAlert(id: number) {
  const alert = notices.items.find(entry => entry.id === id)
  if (!alert) return
  notices.markRead(id)
  closeMenu()
  const destination = alert.path
  if (destination && visibleNavigation.value.some(item => destination === item.path || destination.startsWith(`${item.path}?`))) {
    void router.push(destination)
  }
}

function trapMobileFocus(event: KeyboardEvent) {
  if (!mobileOpen.value || commandOpen.value || event.key !== 'Tab' || !sidebar.value) return
  const items = focusableIn(sidebar.value)
  if (!items.length) {
    event.preventDefault()
    sidebar.value.focus({ preventScroll: true })
    return
  }
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  if (event.shiftKey && (active === first || active === sidebar.value || !sidebar.value.contains(active))) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (active === last || !sidebar.value.contains(active))) {
    event.preventDefault()
    first.focus()
  }
}

function handleKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (commandOpen.value) closeCommand()
    else showCommand()
    return
  }
  if (event.key === 'Escape') {
    if (commandOpen.value) {
      closeCommand()
      return
    }
    if (openMenu.value) {
      closeMenu()
      return
    }
    closeMobileNav()
    return
  }
  trapMobileFocus(event)
}

function closeOutside(event: PointerEvent) {
  if (openMenu.value && event.target instanceof Element && !event.target.closest('.mistora-account, .mistora-notifications')) closeMenu(false)
}

function syncMobileViewport() {
  compactViewport.value = Boolean(mobileMedia?.matches)
  if (!mobileMedia?.matches) closeMobileNav(false)
}

watch(commandOpen, (open, wasOpen) => {
  if (wasOpen && !open) restoreCommandFocus()
})

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('pointerdown', closeOutside)
  mobileMedia?.addEventListener('change', syncMobileViewport)
  syncMobileViewport()
})
onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('pointerdown', closeOutside)
  mobileMedia?.removeEventListener('change', syncMobileViewport)
})
</script>

<template>
  <div class="mistora-shell" :class="{ 'is-collapsed': collapsed, 'is-drawer-open': mobileOpen }">
    <a class="mistora-skip-link" href="#mistora-main" :inert="mobileOpen || undefined" @click="skipToMain">跳至主内容</a>
    <div class="mistora-wallpaper" aria-hidden="true" />
    <button v-if="mobileOpen" class="mistora-drawer-scrim" type="button" tabindex="-1" aria-label="关闭导航" @click="closeMobileNav()" />
    <aside
      id="mistora-navigation"
      ref="sidebar"
      class="mistora-sidebar"
      aria-label="侧边栏"
      :tabindex="mobileOpen ? -1 : undefined"
      :role="mobileOpen ? 'dialog' : undefined"
      :aria-modal="mobileOpen ? true : undefined"
    >
      <div class="mistora-brand">
        <RouterLink to="/" class="mistora-brand-link" aria-label="Mistora. 经营工作台，数据概览" @click="closeMobileNav()">
          <img :src="logoUrl" width="42" height="42" alt="" />
          <span class="mistora-brand-copy">
            <strong>Mistora<span>.</span></strong>
            <small>经营工作台</small>
          </span>
        </RouterLink>
        <button class="mistora-icon-button mistora-collapse" type="button" :aria-label="collapsed ? '展开导航' : '折叠导航'" :title="collapsed ? '展开导航' : '折叠导航'" @click="collapsed = !collapsed">
          <PanelLeftOpen v-if="collapsed" /><PanelLeftClose v-else />
        </button>
        <button class="mistora-icon-button mistora-drawer-close" type="button" aria-label="关闭导航" @click="closeMobileNav()"><X /></button>
      </div>

      <nav class="mistora-nav" aria-label="主导航">
        <div v-for="[group, items] in groups" :key="group" class="mistora-nav-group">
          <div class="mistora-nav-label">{{ group }}</div>
          <RouterLink
            v-for="item in items"
            :key="item.path"
            :to="item.path"
            :title="collapsed ? item.title : undefined"
            :aria-label="item.title"
            class="mistora-nav-link"
            exact-active-class="is-current"
            @click="closeMobileNav()"
          >
            <component :is="icons[item.path] ?? CircleHelp" />
            <span>{{ item.title }}</span>
          </RouterLink>
        </div>
      </nav>

      <div class="mistora-account">
        <button ref="accountButton" type="button" class="mistora-account-button" :title="collapsed ? '切换演示角色' : undefined" :aria-expanded="openMenu === 'account'" :aria-controls="openMenu === 'account' ? 'mistora-account-menu' : undefined" @click="toggleMenu('account')">
          <span class="mistora-avatar" aria-hidden="true">{{ session.name.slice(0, 1) }}</span>
          <span class="mistora-account-copy"><strong>{{ session.name }}</strong><small>{{ session.role === 'admin' ? '管理员' : '访客' }}</small></span>
          <span class="mistora-sr-only">切换演示角色</span>
          <ChevronsUpDown class="mistora-account-arrow" />
        </button>
        <Transition name="mistora-pop">
          <div v-if="openMenu === 'account'" id="mistora-account-menu" class="mistora-popover mistora-role-popover">
            <div class="mistora-popover-heading"><div><h2>切换演示角色</h2><p>体验不同的操作权限</p></div></div>
            <button v-for="entry in [{ key: 'admin', label: '管理员', desc: '访问全部页面与功能' }, { key: 'viewer', label: '访客', desc: '仅可查看有权限的内容' }] as const" :key="entry.key" class="mistora-role-option" type="button" :aria-pressed="session.role === entry.key" @click="changeRole(entry.key)">
              <span><strong>{{ entry.label }}</strong><small>{{ entry.desc }}</small></span><Check v-if="session.role === entry.key" />
            </button>
          </div>
        </Transition>
      </div>
    </aside>

    <div class="mistora-main" :inert="mobileOpen || undefined">
      <header class="mistora-topbar">
        <div class="mistora-breadcrumb">
          <button ref="menuButton" class="mistora-icon-button mistora-mobile-menu" type="button" aria-label="打开导航" aria-controls="mistora-navigation" :aria-expanded="mobileOpen" @click="openMobileNav"><Menu /></button>
          <span class="mistora-breadcrumb-icon"><LayoutDashboard /></span>
          <span class="mistora-breadcrumb-root">工作台</span><span class="mistora-breadcrumb-divider" aria-hidden="true">/</span><strong>{{ currentPage }}</strong>
        </div>
        <div class="mistora-top-actions">
          <button class="mistora-search-button" type="button" aria-keyshortcuts="Control+k Meta+k" @click="showCommand">
            <Search /><span>搜索<span class="mistora-sr-only">页面、订单或成员</span></span><kbd aria-hidden="true"><Command /> K</kbd>
          </button>
          <span class="mistora-action-divider" aria-hidden="true" />
          <button class="mistora-icon-button mistora-top-icon" type="button" :aria-label="theme.config.mode === 'dark' ? '切换浅色模式' : '切换深色模式'" :title="theme.config.mode === 'dark' ? '切换浅色模式' : '切换深色模式'" @click="theme.toggleMode()">
            <Sun v-if="theme.config.mode === 'dark'" /><Moon v-else />
          </button>
          <div class="mistora-notifications">
            <button ref="alertsButton" class="mistora-icon-button mistora-top-icon mistora-bell" type="button" :aria-label="unreadCount ? `通知，${unreadCount} 条未读` : '通知'" :aria-expanded="openMenu === 'alerts'" aria-controls="mistora-alerts-menu" title="通知" @click="toggleMenu('alerts')">
              <Bell /><i v-if="unreadCount" />
            </button>
            <Transition name="mistora-pop">
              <div v-if="openMenu === 'alerts'" id="mistora-alerts-menu" class="mistora-popover mistora-alerts-popover">
                <div class="mistora-popover-heading"><div><h2>消息通知</h2><p>{{ unreadCount ? `${unreadCount} 条未读消息` : notices.items.length ? '你已经读完所有消息' : '还没有新的操作通知' }}</p></div><button v-if="unreadCount" type="button" class="mistora-mark-read" @click="notices.markAllRead()">全部已读</button></div>
                <p v-if="!notices.items.length" class="mistora-alert-empty">导出订单或修改订单状态后，会显示在这里。</p>
                <button v-for="alert in notices.items" :key="alert.id" type="button" class="mistora-alert-option" @click="openAlert(alert.id)">
                  <span class="mistora-alert-icon"><Bell /></span>
                  <span><strong>{{ alert.title }}<i v-if="!alert.read" /></strong><small>{{ alert.description }}</small></span>
                </button>
              </div>
            </Transition>
          </div>
        </div>
      </header>
      <main id="mistora-main" class="mistora-page" tabindex="-1"><slot /></main>
    </div>
    <CommandCenter
      v-if="commandMounted"
      v-model:open="commandOpen"
      :items="visibleNavigation"
      :icons="icons"
    />
    <Notification
      v-if="notices.toast"
      :key="noticePlacement"
      v-model:open="notices.open"
      :placement="noticePlacement"
      type="success"
      :message="notices.toast.title"
      :description="notices.toast.description"
    />
  </div>
</template>
