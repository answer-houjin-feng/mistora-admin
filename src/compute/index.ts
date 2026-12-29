import { sumCents } from './sum'
import { errorMessage, type WorkerMode, type WorkerResponse, type WorkerResult } from './protocol'

export type ComputeMode = 'js' | 'worker' | 'wasm'

const MAX_SAFE_LENGTH = Math.floor(Number.MAX_SAFE_INTEGER / 0xffff_ffff)

function abortError(): DOMException {
  return new DOMException('Aggregation aborted', 'AbortError')
}

function runWorker(values: Uint32Array, mode: WorkerMode, signal?: AbortSignal) {
  return new Promise<WorkerResult>((resolve, reject) => {
    const worker = new Worker(new URL('./aggregate.worker.ts', import.meta.url), { type: 'module' })
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort)
      worker.terminate()
    }
    const fail = (error: unknown) => {
      cleanup()
      reject(error)
    }
    const onAbort = () => fail(abortError())

    try {
      signal?.addEventListener('abort', onAbort, { once: true })
      if (signal?.aborted) {
        onAbort()
        return
      }
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        if ('error' in event.data) {
          fail(new Error(event.data.error))
          return
        }
        cleanup()
        resolve(event.data)
      }
      worker.onerror = (event) => fail(new Error(event.message || 'Worker execution failed'))
      worker.onmessageerror = () => fail(new Error('Worker response could not be decoded'))
      // Transfer a snapshot rather than detaching the caller's buffer.
      const copy = new Uint32Array(values)
      worker.postMessage({ values: copy, mode }, [copy.buffer])
    } catch (error) {
      fail(error)
    }
  })
}

export async function aggregateCents(
  values: Uint32Array,
  mode: ComputeMode,
  signal?: AbortSignal,
): Promise<{ total: number; elapsedMs: number; engine: ComputeMode; fallback?: string }> {
  if (signal?.aborted) throw abortError()
  if (values.length > MAX_SAFE_LENGTH) {
    throw new RangeError(`Aggregation supports at most ${MAX_SAFE_LENGTH} values`)
  }

  const start = performance.now()
  let result: { total: number; engine: ComputeMode; fallback?: string }
  if (mode === 'js') {
    result = { total: sumCents(values), engine: 'js' }
  } else {
    try {
      result = await runWorker(values, mode, signal)
    } catch (error) {
      if (signal?.aborted) throw abortError()
      result = { total: sumCents(values), engine: 'js', fallback: `Worker: ${errorMessage(error)}` }
    }
  }
  if (signal?.aborted) throw abortError()
  return { ...result, elapsedMs: performance.now() - start }
}
