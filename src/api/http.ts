import axios, { type AxiosRequestConfig } from 'axios'

interface ClientOptions {
  baseURL?: string
  timeoutMs?: number
  /** 通过独立的登录接口更新服务端会话；不要用当前客户端调用自身。 */
  refreshSession?: () => Promise<void>
}

type ApiRequest = Pick<AxiosRequestConfig, 'url' | 'method' | 'params' | 'data' | 'headers' | 'responseType'> & {
  url: string
  signal?: AbortSignal
}

/** 一个客户端对应一个后端会话。取消、超时和非成功响应均交给调用方处理。 */
export function createApiClient({ baseURL = '/api', timeoutMs = 15_000, refreshSession }: ClientOptions = {}) {
  const client = axios.create({ baseURL, timeout: timeoutMs, allowAbsoluteUrls: false })
  let refreshing: Promise<void> | undefined
  let generation = 0

  async function request<T>(config: ApiRequest): Promise<T> {
    const requestedGeneration = generation
    try {
      return (await client.request<T>(config)).data
    } catch (error) {
      const method = config.method?.toUpperCase() ?? 'GET'
      // 不自动重放写操作：发生错误时不能假定服务端尚未执行写入。
      if (!refreshSession || !axios.isAxiosError(error) || error.response?.status !== 401
        || !['GET', 'HEAD'].includes(method)) throw error

      config.signal?.throwIfAborted()
      if (generation === requestedGeneration) {
        // 多个请求同时过期时只续期一次；晚到的旧响应复用已更新的会话。
        refreshing ??= refreshSession()
          .then(() => { generation++ })
          .finally(() => { refreshing = undefined })
        await refreshing
      }
      config.signal?.throwIfAborted()
      return (await client.request<T>(config)).data
    }
  }

  return { request }
}
