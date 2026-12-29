<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Bell, ChevronsUpDown, CircleHelp, Command, Component, FlaskConical, LayoutDashboard, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Settings, ShoppingBag, Sun, Users, X, Check } from '@lucide/vue'
import { Notification } from '@mistora/ui'
import { navigation } from '@/router/navigation'
import { useNoticeStore } from '@/stores/notices'
import { useSessionStore } from '@/stores/session'
import { useThemeStore } from '@/stores/theme'
import CommandCenter from './CommandCenter.vue'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const theme = useThemeStore()
const notices = useNoticeStore()
const collapsed = ref(false)
const mobileOpen = ref(false)
const commandOpen = ref(false)
const openMenu = ref<'account' | 'alerts' | null>(null)
const logoUrl = `${import.meta.env.BASE_URL}brand.svg`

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
const currentPage = computed(() => navigation.find(item => item.path === route.path)?.title ?? '数据概览')
const unreadCount = computed(() => notices.unreadCount)

function toggleMenu(menu: NonNullable<typeof openMenu.value>) {
  openMenu.value = openMenu.value === menu ? null : menu
}

function changeRole(role: 'admin' | 'viewer') {
  session.setRole(role)
  openMenu.value = null
}

function showCommand() {
  openMenu.value = null
  commandOpen.value = true
}

function openAlert(id: number) {
  const alert = notices.items.find(entry => entry.id === id)
  if (!alert) return
  notices.markRead(id)
  openMenu.value = null
  const destination = alert.path
  if (destination && visibleNavigation.value.some(item => destination === item.path || destination.startsWith(`${item.path}?`))) {
    void router.push(destination)
  }
}

function handleKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (commandOpen.value) commandOpen.value = false
    else showCommand()
  }
  if (event.key === 'Escape' && !commandOpen.value) {
    openMenu.value = null
    mobileOpen.value = false
  }
}

function closeOutside(event: PointerEvent) {
  if (openMenu.value && event.target instanceof Element && !event.target.closest('.mistora-account, .mistora-notifications')) openMenu.value = null
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('pointerdown', closeOutside)
})
onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('pointerdown', closeOutside)
})
</script>

<template>
  <div class="mistora-shell" :class="{ 'is-collapsed': collapsed, 'is-drawer-open': mobileOpen }">
    <div class="mistora-wallpaper" aria-hidden="true" />
    <button v-if="mobileOpen" class="mistora-drawer-scrim" aria-label="关闭导航" @click="mobileOpen = false" />
    <aside id="mistora-navigation" class="mistora-sidebar" aria-label="侧边栏">
      <div class="mistora-brand">
        <RouterLink to="/" class="mistora-brand-link" aria-label="Mistora. 经营工作台，数据概览" @click="mobileOpen = false">
          <img :src="logoUrl" width="42" height="42" alt="" />
          <span class="mistora-brand-copy">
            <strong>Mistora<span>.</span></strong>
            <small>经营工作台</small>
          </span>
        </RouterLink>
        <button class="mistora-icon-button mistora-collapse" type="button" :aria-label="collapsed ? '展开导航' : '折叠导航'" :title="collapsed ? '展开导航' : '折叠导航'" @click="collapsed = !collapsed">
          <PanelLeftOpen v-if="collapsed" /><PanelLeftClose v-else />
        </button>
        <button class="mistora-icon-button mistora-drawer-close" type="button" aria-label="关闭导航" @click="mobileOpen = false"><X /></button>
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
            @click="mobileOpen = false"
          >
            <component :is="icons[item.path] ?? CircleHelp" />
            <span>{{ item.title }}</span>
          </RouterLink>
        </div>
      </nav>

      <div class="mistora-account">
        <button type="button" class="mistora-account-button" :title="collapsed ? '切换演示角色' : undefined" :aria-expanded="openMenu === 'account'" :aria-controls="openMenu === 'account' ? 'mistora-account-menu' : undefined" @click="toggleMenu('account')">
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

    <div class="mistora-main">
      <header class="mistora-topbar">
        <div class="mistora-breadcrumb">
          <button class="mistora-icon-button mistora-mobile-menu" type="button" aria-label="打开导航" aria-controls="mistora-navigation" :aria-expanded="mobileOpen" @click="mobileOpen = true"><Menu /></button>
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
            <button class="mistora-icon-button mistora-top-icon mistora-bell" type="button" :aria-label="unreadCount ? `通知，${unreadCount} 条未读` : '通知'" :aria-expanded="openMenu === 'alerts'" aria-controls="mistora-alerts-menu" title="通知" @click="toggleMenu('alerts')">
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
      <main id="mistora-main" class="mistora-page"><slot /></main>
    </div>
    <CommandCenter v-model:open="commandOpen" :items="visibleNavigation" :icons="icons" />
    <Notification v-if="notices.toast" v-model:open="notices.open" type="success" :message="notices.toast.title" :description="notices.toast.description" />
  </div>
</template>
