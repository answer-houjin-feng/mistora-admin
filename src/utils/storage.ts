interface CacheRecord {
  value: unknown
  expires?: number
}

/** 仅用于可丢弃的非敏感偏好。隐私模式禁止访问存储时，当前页面仍可工作。 */
export function createCache(namespace: string, getStorage: () => Storage = () => localStorage) {
  const keyFor = (key: string) => `${namespace}:${key}`

  function read(key: string): unknown {
    try {
      const storage = getStorage()
      const raw = storage.getItem(keyFor(key))
      if (!raw) return undefined
      const record: CacheRecord = JSON.parse(raw)
      if (record.expires !== undefined && record.expires <= Date.now()) {
        storage.removeItem(keyFor(key))
        return undefined
      }
      return record.value
    } catch {
      // 损坏的旧记录或禁用的存储均按缓存未命中处理。
      return undefined
    }
  }

  function write(key: string, value: unknown, ttlMs?: number): boolean {
    try {
      const expires = ttlMs === undefined ? undefined : Date.now() + ttlMs
      getStorage().setItem(keyFor(key), JSON.stringify({ value, expires }))
      return true
    } catch {
      return false
    }
  }

  return { read, write }
}
