export interface TimingOptions {
  /** 周期开始时立即执行。防抖默认否，节流默认是。 */
  leading?: boolean
  /** 周期结束时用最后一次参数执行。默认是。 */
  trailing?: boolean
  /** 连续调用时，距上次执行不超过该间隔。节流会把它设为等待时间。 */
  maxWait?: number
}

export interface TimedFunction<T extends (...args: never[]) => unknown> {
  (this: ThisParameterType<T>, ...args: Parameters<T>): ReturnType<T> | undefined
  /** 丢弃尚未执行的调用，并结束当前周期。 */
  cancel(): void
  /** 立刻执行尚未完成的调用，没有待执行调用时返回上次结果。 */
  flush(): ReturnType<T> | undefined
  /** 是否还有一次调用在等待结束。 */
  pending(): boolean
}

function waitOf(waitMs: number) {
  return Number.isFinite(waitMs) ? Math.max(0, waitMs) : 0
}

/** 把连续调用收成一次。默认在停止调用 waitMs 后再执行。 */
export function debounce<T extends (...args: never[]) => unknown>(
  fn: T,
  waitMs: number,
  options: TimingOptions = {},
): TimedFunction<T> {
  const wait = waitOf(waitMs)
  const leading = options.leading === true
  const trailing = options.trailing !== false
  const maxing = options.maxWait !== undefined
  const maxWait = maxing ? Math.max(waitOf(options.maxWait ?? 0), wait) : 0

  let timer: ReturnType<typeof setTimeout> | undefined
  let lastCall: (() => ReturnType<T>) | undefined
  let lastCallTime: number | undefined
  let lastInvokeTime = 0
  let result: ReturnType<T> | undefined

  function invoke(time: number) {
    const call = lastCall
    if (!call) return result
    lastCall = undefined
    lastInvokeTime = time
    result = call()
    return result
  }

  function since(time: number, mark: number | undefined) {
    return mark === undefined ? 0 : time - mark
  }

  function shouldInvoke(time: number) {
    if (lastCallTime === undefined) return true
    const sinceCall = since(time, lastCallTime)
    return sinceCall >= wait || sinceCall < 0 || (maxing && since(time, lastInvokeTime) >= maxWait)
  }

  function remaining(time: number) {
    const timeWaiting = wait - since(time, lastCallTime)
    return maxing ? Math.min(timeWaiting, maxWait - since(time, lastInvokeTime)) : timeWaiting
  }

  function start(delay: number) {
    timer = setTimeout(onTimer, delay)
  }

  function clearTimer() {
    if (timer === undefined) return
    clearTimeout(timer)
    timer = undefined
  }

  function trailingEdge(time: number) {
    clearTimer()
    if (trailing && lastCall) return invoke(time)
    lastCall = undefined
    return result
  }

  function leadingEdge(time: number) {
    lastInvokeTime = time
    start(wait)
    return leading ? invoke(time) : result
  }

  function onTimer() {
    const time = Date.now()
    if (shouldInvoke(time)) {
      trailingEdge(time)
      return
    }
    start(remaining(time))
  }

  function debounced(this: ThisParameterType<T>, ...args: Parameters<T>) {
    const time = Date.now()
    const invoking = shouldInvoke(time)
    lastCall = fn.bind(this, ...args) as () => ReturnType<T>
    lastCallTime = time

    if (invoking) {
      if (timer === undefined) return leadingEdge(time)
      if (maxing) {
        clearTimer()
        start(wait)
        return invoke(time)
      }
    }
    if (timer === undefined) start(wait)
    return result
  }

  function cancel() {
    clearTimer()
    lastCall = undefined
    lastCallTime = undefined
    lastInvokeTime = 0
  }

  function flush() {
    return timer === undefined ? result : trailingEdge(Date.now())
  }

  function pending() {
    return lastCall !== undefined
  }

  return Object.assign(debounced, { cancel, flush, pending })
}

/** 限制执行频率。默认立即执行，并在每个周期结束时补上最后一次参数。 */
export function throttle<T extends (...args: never[]) => unknown>(
  fn: T,
  waitMs: number,
  options: Pick<TimingOptions, 'leading' | 'trailing'> = {},
): TimedFunction<T> {
  return debounce(fn, waitMs, {
    leading: options.leading !== false,
    trailing: options.trailing !== false,
    maxWait: waitMs,
  })
}
