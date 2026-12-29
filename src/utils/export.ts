import type { Order } from '@/models/order'

/** 使用标准 CSV 转义，避免表格软件把用户输入解释为公式。 */
function csvCell(value: string | number) {
  const text = String(value)
  const prefix = typeof value === 'string' && /^\s*[=+@-]/.test(text) ? "'" : ''
  return `"${prefix}${text.replaceAll('"', '""')}"`
}

export function ordersCsv(rows: readonly Order[]) {
  const header = ['订单编号', '客户', '商品', '金额（元）', '订单状态', '渠道', '下单时间']
  const values = rows.map(row => [
    row.id, row.customer, row.product, row.amount.toFixed(2), row.status, row.channel, row.createdAt,
  ])
  return '\ufeff' + [header, ...values].map(row => row.map(csvCell).join(',')).join('\r\n')
}

export function downloadFile(file: Blob, filename: string) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // 让浏览器先接收下载请求，再释放本次创建的 URL。
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportOrders(rows: readonly Order[]) {
  const file = new Blob([ordersCsv(rows)], { type: 'text/csv;charset=utf-8' })
  downloadFile(file, 'Mistora-订单.csv')
}
