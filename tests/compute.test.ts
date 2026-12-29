import { readFile } from 'node:fs/promises'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { aggregateCents } from '../src/compute'
import type { WorkerRequest, WorkerResponse } from '../src/compute/protocol'
import { sumInWorker } from '../src/compute/worker-sum'

afterEach(() => vi.unstubAllGlobals())

describe('cent aggregation', () => {
  it('sums on the main thread and rejects an unsafe input length', async () => {
    await expect(aggregateCents(new Uint32Array([0xffff_ffff, 1]), 'js')).resolves.toMatchObject({
      total: 0x1_0000_0000,
      engine: 'js',
    })
    await expect(aggregateCents(new Uint32Array(2 ** 21 + 1), 'js')).rejects.toThrow(RangeError)
  })

  it('runs the committed WASM for empty input and unsigned values spanning scratch pages', async () => {
    const bytes = Uint8Array.from(await readFile(new URL('../src/compute/sum.wasm', import.meta.url)))
    vi.stubGlobal('fetch', vi.fn(async () => new Response(bytes)))
    await expect(sumInWorker({ values: new Uint32Array(), mode: 'wasm' })).resolves.toEqual({
      total: 0,
      engine: 'wasm',
    })
    const values = new Uint32Array(17_000).fill(0xffff_ffff)
    await expect(sumInWorker({ values, mode: 'wasm' })).resolves.toEqual({
      total: values.length * 0xffff_ffff,
      engine: 'wasm',
    })
  })

  it('reports WASM loading and execution failures and uses JS in the worker', async () => {
    const fetchWasm = vi.fn(async () => new Response(null, { status: 503 }))
    vi.stubGlobal('fetch', fetchWasm)
    const values = new Uint32Array([40, 2])
    await expect(sumInWorker({ values, mode: 'worker' })).resolves.toEqual({ total: 42, engine: 'worker' })
    expect(fetchWasm).not.toHaveBeenCalled()
    await expect(sumInWorker({ values, mode: 'wasm' })).resolves.toEqual({
      total: 42, engine: 'worker', fallback: 'WASM: HTTP 503',
    })
    const loadTrappingWasm = async () => ({
      memory: new WebAssembly.Memory({ initial: 1 }),
      sum: () => { throw new WebAssembly.RuntimeError('trap') },
    })
    await expect(sumInWorker({ values, mode: 'wasm' }, loadTrappingWasm)).resolves.toEqual({
      total: 42, engine: 'worker', fallback: 'WASM: trap',
    })
  })

  it('reports Worker unavailability before using main-thread JS', async () => {
    vi.stubGlobal('Worker', undefined)
    await expect(aggregateCents(new Uint32Array([42]), 'worker')).resolves.toMatchObject({
      total: 42,
      engine: 'js',
      fallback: expect.stringMatching(/^Worker: .+/),
    })
  })

  it('cancels only its own worker and transfers a snapshot without damaging the caller input', async () => {
    const workers: TestWorker[] = []
    class TestWorker {
      onmessage?: (event: { data: WorkerResponse }) => void
      terminate = vi.fn()
      request?: WorkerRequest

      constructor() { workers.push(this) }

      postMessage(request: WorkerRequest, transfer: ArrayBuffer[]) {
        this.request = structuredClone(request, { transfer })
      }
    }
    vi.stubGlobal('Worker', TestWorker)
    const input = new Uint32Array([100, 40, 2, 200])
    const values = input.subarray(1, 3)
    const controller = new AbortController()
    const cancelled = aggregateCents(values, 'wasm', controller.signal)
    const active = aggregateCents(values, 'worker')
    const [first, second] = workers as [TestWorker, TestWorker]
    expect(second.request?.values).toEqual(new Uint32Array([40, 2]))
    controller.abort()
    await expect(cancelled).rejects.toMatchObject({ name: 'AbortError' })
    expect(first.terminate).toHaveBeenCalledTimes(1)
    expect(second.terminate).not.toHaveBeenCalled()
    second.onmessage?.({ data: await sumInWorker(second.request!) })
    await expect(active).resolves.toMatchObject({ total: 42, engine: 'worker', elapsedMs: expect.any(Number) })
    expect(second.terminate).toHaveBeenCalledTimes(1)
    expect(input).toEqual(new Uint32Array([100, 40, 2, 200]))

    await expect(aggregateCents(values, 'wasm', controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
    expect(workers).toHaveLength(2)
  })
})
