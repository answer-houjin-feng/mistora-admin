<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowUpRight, Download, ShoppingBag, Wallet, Workflow } from '@lucide/vue'
import {
  Alert, Button, CopyText, Drawer, Empty, GlassCard, ProDescriptions, ProSearch, ProTable, Select, StatusTag,
  type ProDescriptionsField, type ProSearchField, type ProSearchValues,
} from '@mistora/ui'
import { orderStatuses, useOrdersStore, type Order } from '@/stores/orders'
import { useNoticeStore } from '@/stores/notices'
import { useSessionStore } from '@/stores/session'
import { exportOrders } from '@/utils/export'
import PageHeading from '../shared/PageHeading.vue'
import { formatYuan } from '../shared/status'

const orders = useOrdersStore()
const notices = useNoticeStore()
const session = useSessionStore()
const route = useRoute()
const router = useRouter()

const draft = ref<ProSearchValues>({})
const filters = ref<ProSearchValues>({})
const page = ref(1)
const pageSize = ref(10)
const pendingStatus = ref<Order['status']>()
const exportError = ref('')
const detailError = ref('')
const saving = ref(false)

const statusOptions = orderStatuses.map(value => ({ value, label: value }))
const orderStatusTags = {
  已完成: { label: '已完成', tone: 'success' },
  处理中: { label: '处理中', tone: 'info' },
  待支付: { label: '待支付', tone: 'warning' },
  已取消: { label: '已取消', tone: 'neutral' },
} as const
const channelOptions = computed(() =>
  [...new Set(orders.rows.map(order => order.channel))].map(value => ({ value, label: value })),
)
const searchFields = computed<ProSearchField[]>(() => [
  { name: 'keyword', label: '订单', placeholder: '搜索订单编号、客户或商品' },
  { name: 'status', label: '状态', type: 'select', placeholder: '全部状态', options: statusOptions },
  { name: 'channel', label: '渠道', type: 'select', placeholder: '全部渠道', options: channelOptions.value },
])
const detailFields: ProDescriptionsField[] = [
  { key: 'customer', label: '客户' },
  { key: 'product', label: '商品' },
  { key: 'amount', label: '订单金额' },
  { key: 'channel', label: '渠道' },
  { key: 'createdAt', label: '下单时间' },
]
const filtered = computed(() => {
  const query = String(filters.value.keyword ?? '').trim().toLowerCase()
  const status = filters.value.status
  const channel = filters.value.channel
  return orders.rows.filter(order =>
    (!query || [order.id, order.customer, order.product].some(value => value.toLowerCase().includes(query))) &&
    (!status || order.status === status) &&
    (!channel || order.channel === channel),
  )
})
const stats = computed(() => {
  const completedAmount = orders.rows.reduce((total, order) => order.status === '已完成' ? total + order.amount : total, 0)
  return [
    { label: '全部订单', value: orders.rows.length.toLocaleString('zh-CN'), icon: ShoppingBag },
    { label: '处理中', value: orders.rows.filter(order => order.status === '处理中').length.toLocaleString('zh-CN'), icon: Workflow },
    { label: '已完成金额', value: formatYuan(completedAmount), icon: Wallet },
  ]
})
const columns = [
  { title: '订单编号', dataIndex: 'id', width: 140 },
  { title: '客户', dataIndex: 'customer', width: 110 },
  { title: '商品', dataIndex: 'product', ellipsis: true },
  { title: '金额', dataIndex: 'amount', align: 'right' as const, width: 100 },
  { title: '状态', dataIndex: 'status', width: 100 },
  { title: '渠道', dataIndex: 'channel', width: 100 },
  { title: '下单时间', dataIndex: 'createdAt', width: 155 },
  { title: '操作', key: 'action', width: 80, align: 'right' as const },
]
const pagination = computed(() => ({
  current: page.value,
  pageSize: pageSize.value,
  total: filtered.value.length,
  showSizeChanger: true,
  pageSizeOptions: ['10', '20', '50'],
  showTotal: (total: number) => `共 ${total} 条`,
  onChange: (next: number, size: number) => {
    page.value = size === pageSize.value ? next : 1
    pageSize.value = size
  },
}))

const detailId = computed(() => {
  const id = route.query.id
  return typeof id === 'string' ? id : Array.isArray(id) ? id[0] : undefined
})
const selectedOrder = computed(() => orders.rows.find(order => order.id === detailId.value))
function applyFilters(values: ProSearchValues) {
  filters.value = { ...values }
  page.value = 1
}
watch([detailId, () => selectedOrder.value?.status], ([, current]) => {
  pendingStatus.value = current
  detailError.value = ''
}, { immediate: true })

function openDetail(id: string) {
  void router.replace({ query: { ...route.query, id } })
}

function closeDetail() {
  const query = { ...route.query }
  delete query.id
  void router.replace({ query })
}

async function saveStatus() {
  const order = selectedOrder.value
  const next = pendingStatus.value
  if (!order || !next || !session.can('orders:write') || saving.value) return
  saving.value = true
  detailError.value = ''
  try {
    await orders.setStatus(order.id, next)
    notices.push({ title: '订单状态已更新', description: `${order.id} 已改为${next}`, path: '/orders' })
    if (detailId.value === order.id) closeDetail()
  } catch {
    if (detailId.value === order.id) detailError.value = '未能更新订单状态，请重试。'
  } finally {
    saving.value = false
  }
}

async function downloadOrders() {
  if (!filtered.value.length || !session.can('orders:export')) return
  exportError.value = ''
  try {
    await exportOrders(filtered.value)
    notices.push({ title: '订单已导出', description: `已导出 ${filtered.value.length} 笔订单`, path: '/orders' })
  } catch {
    exportError.value = '订单未能导出，请重试。'
  }
}
</script>

<template>
  <section class="workspace-page">
    <PageHeading section="业务管理" title="订单管理" description="查找订单、跟进处理进度，并导出当前筛选结果。">
      <template #actions>
        <Button v-if="session.can('orders:export')" :disabled="!filtered.length" @click="downloadOrders">
          <span class="button-icon"><Download />导出订单</span>
        </Button>
      </template>
    </PageHeading>

    <div class="metrics">
      <GlassCard v-for="item in stats" :key="item.label" class="metric">
        <span class="metric-icon"><component :is="item.icon" :size="16" :stroke-width="1.7" /></span>
        <span class="metric-label">{{ item.label }}</span>
        <strong class="numeric">{{ item.value }}</strong>
      </GlassCard>
    </div>

    <Alert v-if="exportError" class="inline-alert" type="error" :message="exportError" show-icon />
    <ProSearch v-model="draft" class="order-search" :fields="searchFields" :collapsed-count="3" search-text="查询" reset-text="重置" @search="applyFilters" @reset="applyFilters" />
    <div class="table-area">
      <ProTable title="订单列表" row-key="id" size="middle" :columns="columns" :data-source="filtered" :pagination="pagination" :scroll="{ x: 880 }" :locale="{ emptyText: '没有找到符合条件的订单' }">
        <template #heading>
          <div><h2>订单列表</h2><p>提交查询后更新列表，订单按下单时间倒序排列。</p></div>
        </template>
        <template #bodyCell="{ column, record, text }">
          <template v-if="column.dataIndex === 'id'"><span class="order-number">{{ record.id }}</span></template>
          <template v-else-if="column.dataIndex === 'amount'"><span class="numeric">{{ formatYuan(record.amount) }}</span></template>
          <template v-else-if="column.dataIndex === 'status'"><StatusTag :status="record.status" :statuses="orderStatusTags" /></template>
          <template v-else-if="column.key === 'action'">
            <Button type="link" size="small" :aria-label="`查看订单详情 ${record.id}`" @click="openDetail(record.id)">
              <span class="button-icon">详情<ArrowUpRight /></span>
            </Button>
          </template>
          <template v-else>{{ text }}</template>
        </template>
      </ProTable>
    </div>

    <Drawer :open="Boolean(detailId)" title="订单详情" width="min(430px, 100vw)" get-container=".mist-root" @close="closeDetail">
      <template v-if="selectedOrder">
        <div class="detail-top">
          <CopyText :text="selectedOrder.id" copy-label="复制订单号"><template #default="{ text }"><strong>{{ text }}</strong></template></CopyText>
          <StatusTag :status="selectedOrder.status" :statuses="orderStatusTags" />
        </div>
        <ProDescriptions :fields="detailFields" :data="{ ...selectedOrder, amount: formatYuan(selectedOrder.amount) }" />
        <div v-if="session.can('orders:write')" class="detail-edit">
          <label class="field-label" for="order-detail-status">调整订单状态</label>
          <Select id="order-detail-status" v-model:value="pendingStatus" aria-label="调整订单状态" :options="statusOptions" style="width:100%" />
        </div>
        <Alert v-if="detailError" class="inline-alert" type="error" :message="detailError" show-icon />
      </template>
      <Empty v-else description="未找到该订单，可能已不在当前订单列表中。" />
      <template #footer>
        <div class="drawer-foot">
          <Button @click="closeDetail">关闭</Button>
          <Button v-if="selectedOrder && session.can('orders:write')" type="primary" :disabled="!pendingStatus || pendingStatus === selectedOrder.status" :loading="saving" @click="saveStatus">保存状态</Button>
        </div>
      </template>
    </Drawer>
  </section>
</template>

<style scoped lang="scss" src="../shared/pages.scss"></style>
<style scoped lang="scss">
@use '../../styles/breakpoints' as bp;

.metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 15px;
}

.metric {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  column-gap: 11px;
  row-gap: 4px;
  padding: 14px 16px;
  min-width: 0;
}

.metric-icon {
  grid-row: span 2;
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  color: var(--mist-accent);
  background: color-mix(in srgb, var(--mist-accent) 13%, transparent);
  border: 1px solid color-mix(in srgb, var(--mist-accent) 23%, transparent);
  border-radius: 11px;
}

.metric-label {
  color: var(--mist-muted);
  font-size: 12px;
}

.metric strong {
  color: var(--mist-text);
  font-size: clamp(17px, 2.1vw, 23px);
  line-height: 1.18;
  letter-spacing: -.045em;
  overflow-wrap: anywhere;
}

.order-search {
  margin-bottom: 14px;
}

.order-number {
  font-variant-numeric: tabular-nums;
  font-weight: 650;
}

.detail-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;

  strong {
    font-size: 20px;
    overflow-wrap: anywhere;
  }
}

.detail-edit {
  margin-top: 14px;
}

.inline-alert {
  margin: 12px 0;
}

@media (max-width: bp.$orders-metrics-max) {
  .metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px;
  }

  .metric {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    padding: 11px 9px;

    &:last-child {
      grid-column: 1 / -1;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      gap: 3px 9px;

      strong {
        font-size: clamp(19px, 5vw, 23px);
        white-space: nowrap;
      }
    }
  }

  .metric-icon {
    width: 27px;
    height: 27px;
    border-radius: 8px;
  }
}
</style>
