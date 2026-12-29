export const orderStatuses = ['已完成', '处理中', '待支付', '已取消'] as const

export interface Order {
  id: string
  customer: string
  product: string
  amount: number
  status: typeof orderStatuses[number]
  channel: string
  createdAt: string
}
