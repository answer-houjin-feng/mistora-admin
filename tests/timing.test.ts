import { afterEach, describe, expect, it, vi } from 'vitest'
import { debounce, throttle } from '@/utils/timing'

afterEach(() => {
  vi.useRealTimers()
})

function clock() {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
}

describe('防抖', () => {
  it('连续调用只在停止后执行最后一次', () => {
    clock()
    const fn = vi.fn((value: number) => value * 2)
    const run = debounce(fn, 100)

    expect(run(1)).toBeUndefined()
    vi.advanceTimersByTime(60)
    expect(run(2)).toBeUndefined()
    expect(run.pending()).toBe(true)
    vi.advanceTimersByTime(99)
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)

    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith(2)
    expect(run.pending()).toBe(false)
    expect(run.flush()).toBe(4)
  })

  it('leading 立即执行，同一次调用不会在结束时再执行', () => {
    clock()
    const fn = vi.fn((value: string) => value)
    const run = debounce(fn, 100, { leading: true, trailing: true })

    expect(run('一次')).toBe('一次')
    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledTimes(1)

    run('开始')
    vi.advanceTimersByTime(40)
    run('结束')
    vi.advanceTimersByTime(100)
    expect(fn.mock.calls.map(call => call[0])).toEqual(['一次', '开始', '结束'])
  })

  it('只保留 leading 时，等待期内的后续调用被丢弃', () => {
    clock()
    const fn = vi.fn()
    const run = debounce(fn, 100, { leading: true, trailing: false })

    run('先')
    vi.advanceTimersByTime(50)
    run('后')
    vi.advanceTimersByTime(100)
    expect(fn.mock.calls).toEqual([['先']])

    run('下一轮')
    expect(fn).toHaveBeenLastCalledWith('下一轮')
  })

  it('连续输入超过 maxWait 时仍会执行', () => {
    clock()
    const fn = vi.fn()
    const run = debounce(fn, 100, { maxWait: 200 })

    for (let step = 0; step < 6; step += 1) {
      run(step)
      vi.advanceTimersByTime(50)
    }

    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith(3)
    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenLastCalledWith(5)
  })

  it('cancel 丢弃待执行调用，flush 立刻执行并返回结果', () => {
    clock()
    const fn = vi.fn((value: number) => value)
    const run = debounce(fn, 100)

    run(1)
    run.cancel()
    vi.advanceTimersByTime(100)
    expect(fn).not.toHaveBeenCalled()
    expect(run.pending()).toBe(false)

    run(7)
    expect(run.flush()).toBe(7)
    expect(fn).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('保留调用时的 this', () => {
    clock()
    const fn = vi.fn(function (this: { id: number }, amount: number) {
      return this.id + amount
    })
    const run = debounce(fn, 20)
    const owner = { id: 3, run }

    owner.run(4)
    vi.advanceTimersByTime(20)
    expect(fn.mock.instances[0]).toBe(owner)
    expect(run.flush()).toBe(7)
  })
})

describe('节流', () => {
  it('周期内只立即执行一次，并在结束时补上最后一次', () => {
    clock()
    const fn = vi.fn()
    const run = throttle(fn, 100)

    run(1)
    vi.advanceTimersByTime(30)
    run(2)
    vi.advanceTimersByTime(30)
    run(3)
    expect(fn.mock.calls).toEqual([[1]])

    vi.advanceTimersByTime(40)
    expect(fn.mock.calls).toEqual([[1], [3]])
    expect(run.pending()).toBe(false)
  })

  it('可以关闭首尾执行', () => {
    clock()
    const leading = vi.fn()
    const trailing = throttle(leading, 100, { leading: false })
    trailing(1)
    expect(leading).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100)
    expect(leading).toHaveBeenCalledWith(1)

    const immediate = vi.fn()
    const head = throttle(immediate, 100, { trailing: false })
    head(1)
    vi.advanceTimersByTime(40)
    head(2)
    vi.advanceTimersByTime(100)
    expect(immediate.mock.calls).toEqual([[1]])
  })
})
