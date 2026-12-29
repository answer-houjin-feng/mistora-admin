import { errorMessage, type WorkerRequest, type WorkerResponse } from './protocol'
import { sumInWorker } from './worker-sum'

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => Promise<void>) | null
  postMessage(result: WorkerResponse): void
}

scope.onmessage = async ({ data }) => {
  try {
    scope.postMessage(await sumInWorker(data))
  } catch (error) {
    scope.postMessage({ error: errorMessage(error) })
  }
}
