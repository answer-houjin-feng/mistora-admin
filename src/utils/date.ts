const pad = (value: number) => String(value).padStart(2, '0')

/** 用本地日历日分组，不经 UTC 字符串截断，避免午夜附近落入错误日期。 */
export function toDayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function localTime(date: Date): string {
  return `${toDayKey(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function moveDay(date: Date, offset: number) {
  const moved = new Date(date)
  moved.setDate(moved.getDate() + offset)
  return moved
}
