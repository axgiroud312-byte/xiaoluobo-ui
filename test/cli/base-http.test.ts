import { afterEach, describe, expect, it, vi } from 'vitest'
import { BaseHttp } from '../../src/main/services/api-client/base-http'
import { setLogSink, type ILogSink } from '../../src/main/services/logger/logger'

const defaultSink: ILogSink = {
  info: () => {},
  warn: () => {},
  error: () => {},
  debug: () => {}
}

describe('BaseHttp logging', () => {
  afterEach(() => {
    setLogSink(defaultSink)
    vi.restoreAllMocks()
  })

  it('POST 调试日志会脱敏大文本、data URL 和 token', async () => {
    const debug = vi.fn()
    setLogSink({
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug
    })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    ))

    const http = new BaseHttp({
      baseUrl: 'https://example.com',
      timeout: 1000,
      provider: 'dashscope'
    })
    http.setAuthToken('sk-secret')

    await http.post('/chat/completions', {
      model: 'qwen3.6-plus',
      prompt: 'a'.repeat(300),
      token: 'user-token',
      images: ['data:image/png;base64,abcdefg'],
      nested: {
        text: 'b'.repeat(180)
      }
    })

    const debugPayload = debug.mock.calls[0]?.[1]
    const serialized = JSON.stringify(debugPayload)

    expect(serialized).toContain('[text length=300]')
    expect(serialized).toContain('[redacted]')
    expect(serialized).toContain('[1 item(s)]')
    expect(serialized).not.toContain('data:image/png;base64')
    expect(serialized).not.toContain('user-token')
    expect(serialized).not.toContain('a'.repeat(80))
  })
})
