import { createServer, type RequestListener } from 'node:http'
import { once } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApiClient } from '@/api/http'

async function serve(handler: RequestListener) {
  const server = createServer(handler).listen(0, '127.0.0.1')
  await once(server, 'listening')
  afterTest.push(() => new Promise<void>(resolve => server.close(() => resolve())))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('测试服务器未绑定端口')
  return `http://127.0.0.1:${address.port}`
}

const afterTest: (() => Promise<void>)[] = []
afterEach(async () => {
  await Promise.all(afterTest.splice(0).map(dispose => dispose()))
})

describe('API 客户端', () => {
  it('并发读取收到 401 时共享同一次续期，并返回响应体', async () => {
    let attempts = 0
    const baseURL = await serve((_, response) => {
      attempts++
      if (attempts <= 2) return response.writeHead(401).end()
      response.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}')
    })
    const refreshSession = vi.fn(async () => {})
    const { request } = createApiClient({ baseURL, refreshSession })
    const results = await Promise.all([request({ url: '/a' }), request({ url: '/b' })])
    expect(results).toEqual([{ ok: true }, { ok: true }])
    expect(refreshSession).toHaveBeenCalledOnce()
    expect(attempts).toBe(4)
  })

  it('只重试读取一次，不重放写入，不发送已取消的请求', async () => {
    const methods: string[] = []
    const baseURL = await serve((request, response) => {
      methods.push(request.method!)
      response.writeHead(401).end()
    })
    const refreshSession = vi.fn(async () => {})
    const { request } = createApiClient({ baseURL, refreshSession })
    await expect(request({ url: '/a' })).rejects.toMatchObject({ response: { status: 401 } })
    await expect(request({ url: '/b', method: 'POST' })).rejects.toMatchObject({ response: { status: 401 } })
    await expect(request({ url: '/c', signal: AbortSignal.abort() })).rejects.toMatchObject({ code: 'ERR_CANCELED' })
    expect(methods).toEqual(['GET', 'GET', 'POST'])
    expect(refreshSession).toHaveBeenCalledOnce()
  })
})
