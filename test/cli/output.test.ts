// 输出格式化：human / json / ndjson 模式隔离验证
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { setOutputOptions, writeResult, writeEvent, writeInfo } from '../../src/cli/io/output'

describe('CLI output', () => {
  let outSpy: ReturnType<typeof vi.spyOn>
  let errSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    outSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    errSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true)
  })

  afterEach(() => {
    outSpy.mockRestore()
    errSpy.mockRestore()
  })

  it('json 模式下结果写 stdout 且为 JSON', () => {
    setOutputOptions({ mode: 'json', quiet: false, verbose: false, color: false })
    writeResult({ ok: true, id: 'abc' })
    const call = outSpy.mock.calls[0][0] as string
    expect(call.trim()).toBe('{"ok":true,"id":"abc"}')
  })

  it('human 模式下字符串直出', () => {
    setOutputOptions({ mode: 'human', quiet: false, verbose: false, color: false })
    writeResult('hello')
    expect((outSpy.mock.calls[0][0] as string).trim()).toBe('hello')
  })

  it('writeInfo 只写 stderr', () => {
    setOutputOptions({ mode: 'human', quiet: false, verbose: false, color: false })
    writeInfo('proc')
    expect(outSpy).not.toHaveBeenCalled()
    expect(errSpy).toHaveBeenCalled()
  })

  it('ndjson 事件写 stdout，每行一个 JSON', () => {
    setOutputOptions({ mode: 'ndjson', quiet: false, verbose: false, color: false })
    writeEvent({ type: 'progress', percent: 50 })
    writeEvent({ type: 'complete' })
    const lines = outSpy.mock.calls.map(c => (c[0] as string).trim())
    expect(lines[0]).toBe('{"type":"progress","percent":50}')
    expect(lines[1]).toBe('{"type":"complete"}')
  })

  it('human 模式下事件降级到 stderr', () => {
    setOutputOptions({ mode: 'human', quiet: false, verbose: false, color: false })
    writeEvent({ type: 'progress', percent: 10, message: 'hi' })
    expect(outSpy).not.toHaveBeenCalled()
    expect(errSpy).toHaveBeenCalled()
  })

  it('quiet 模式下 info 被抑制', () => {
    setOutputOptions({ mode: 'human', quiet: true, verbose: false, color: false })
    writeInfo('hidden')
    expect(errSpy).not.toHaveBeenCalled()
  })
})
