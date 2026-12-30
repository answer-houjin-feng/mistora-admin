<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { Spotlight, type SpotlightCommand } from '@mistora/ui'
import { useOrdersStore } from '@/stores/orders'
import { useSessionStore } from '@/stores/session'
import { useTeamStore } from '@/stores/team'

const props = defineProps<{
  items: readonly { path: string; title: string; group: string }[]
  icons: Record<string, Component>
}>()
const open = defineModel<boolean>('open', { required: true })
const router = useRouter()
const orders = useOrdersStore()
const session = useSessionStore()
const team = useTeamStore()
const RECENT_ORDERS = 80

const commands = computed<SpotlightCommand[]>(() => [
  ...props.items.map(item => ({
    id: `page:${item.path}`,
    label: item.title,
    description: item.group,
    group: '页面',
    keywords: [item.path],
  })),
  ...(session.can('orders:read') ? orders.rows.slice(0, RECENT_ORDERS).map(order => ({
    id: `order:${order.id}`,
    label: order.id,
    description: `${order.customer} · ${order.product}`,
    group: '订单',
    keywords: [order.customer, order.product, order.channel, order.status],
  })) : []),
  ...(session.can('team:manage') ? team.members.map(member => ({
    id: `member:${member.id}`,
    label: member.name,
    description: `${member.role} · ${member.email}`,
    group: '成员',
    keywords: [member.email, member.role],
  })) : []),
])

function choose(command: SpotlightCommand) {
  if (command.id.startsWith('page:')) void router.push(command.id.slice('page:'.length))
  else if (command.id.startsWith('order:')) void router.push({ path: '/orders', query: { id: command.id.slice('order:'.length) } })
  else if (command.id.startsWith('member:')) void router.push('/team')
}
</script>

<template>
  <Spotlight
    v-model:open="open"
    :commands="commands"
    title="命令中心"
    placeholder="搜索页面、订单号或成员"
    @select="choose"
  >
    <template #command="{ command }">
      <span class="command-copy">
        <component :is="icons[command.id.slice('page:'.length)]" v-if="command.id.startsWith('page:')" />
        <span>{{ command.label }}</span>
        <small v-if="command.description">{{ command.description }}</small>
      </span>
    </template>
    <template #empty>没有找到匹配的页面、订单或成员。</template>
  </Spotlight>
</template>

<style scoped lang="scss">
.command-copy {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;

  span {
    min-width: 0;
  }

  small {
    margin-inline-start: auto;
    color: var(--mist-muted, #536283);
    font-size: 12px;
  }

  svg {
    width: 15px;
    height: 15px;
    flex: none;
    align-self: center;
  }
}
</style>
