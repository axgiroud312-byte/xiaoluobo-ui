// Logger sink 注入
import { describe, it, expect, vi } from 'vitest'
import { Logger, setLogSink, type ILogSink } from '../../src/main/services/logger/logger'

describe('Logger sink', () => {
  it('通过 setLogSink 能把日志导向自定义 sink', () => {
    const infoFn = vi.fn()
    const errFn = vi.fn()
    const sink: ILogSink = {
      info: infoFn,
      warn: vi.fn(),
      error: errFn,
      debug: vi.fn()
    }
    setLogSink(sink)
    const log = new Logger('Test')
    log.info('hello', { x: 1 })
    log.error('boom', new Error('oops'))

    expect(infoFn).toHaveBeenCalledWith('[Test] hello', { x: 1 })
    expect(errFn).toHaveBeenCalledWith('[Test] boom', expect.any(Error), undefined)
  })

  it('child() 带上父作用域', () => {
    const infoFn = vi.fn()
    setLogSink({ info: infoFn, warn: vi.fn(), error: vi.fn(), debug: vi.fn() })
    const parent = new Logger('Parent')
    parent.child('Child').info('msg')
    expect(infoFn).toHaveBeenCalledWith('[Parent:Child] msg', undefined)
  })
})
