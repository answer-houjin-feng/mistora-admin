const statusTones = {
  已完成: 'green',
  处理中: 'blue',
  待支付: 'amber',
  已取消: 'neutral',
} as const

export const statusTone = (status: keyof typeof statusTones) => statusTones[status]

const yuanFormatter = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
export const formatYuan = (amount: number) => yuanFormatter.format(amount)
