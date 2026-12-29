export type WorkerMode = 'worker' | 'wasm'

export interface WorkerRequest {
  values: Uint32Array
  mode: WorkerMode
}

export interface WorkerResult {
  total: number
  engine: WorkerMode
  fallback?: string
}

export type WorkerResponse = WorkerResult | { error: string }

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
