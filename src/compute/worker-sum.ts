import { errorMessage, type WorkerRequest, type WorkerResult } from './protocol'
import { sumCents } from './sum'

interface SumExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory
  sum: (length: number) => bigint
}

async function loadWasm(): Promise<SumExports> {
  const response = await fetch(new URL('./sum.wasm', import.meta.url))
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer())
  return instance.exports as SumExports
}

export async function sumInWorker(
  { values, mode }: WorkerRequest,
  load = loadWasm,
): Promise<WorkerResult> {
  if (mode === 'worker') return { total: sumCents(values), engine: 'worker' }
  try {
    const { memory, sum } = await load()
    // Reuse a fixed-size scratch page so linear memory doesn't grow with the input.
    const scratch = new Uint32Array(memory.buffer)
    if (!scratch.length) throw new Error('WASM scratch memory is empty')
    let total = 0
    let offset = 0
    do {
      const chunk = values.subarray(offset, offset + scratch.length)
      scratch.set(chunk)
      total += Number(sum(chunk.length))
      offset += scratch.length
    } while (offset < values.length)
    return { total, engine: 'wasm' }
  } catch (error) {
    return { total: sumCents(values), engine: 'worker', fallback: `WASM: ${errorMessage(error)}` }
  }
}
