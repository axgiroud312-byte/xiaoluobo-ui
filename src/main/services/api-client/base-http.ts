import { Logger } from '../logger/logger'

// 标准化的 API 错误
export class ApiError extends Error {
  code: number
  provider: string
  endpoint: string
  detail: string
  retryable: boolean

  constructor(opts: {
    message: string
    code?: number
    provider: string
    endpoint: string
    detail?: string
    retryable?: boolean
  }) {
    super(opts.message)
    this.name = 'ApiError'
    this.code = opts.code ?? 0
    this.provider = opts.provider
    this.endpoint = opts.endpoint
    this.detail = opts.detail ?? ''
    // 5xx 和超时可重试，4xx 不可重试
    this.retryable = opts.retryable ?? (opts.code ? opts.code >= 500 : true)
  }
}

export interface BaseHttpConfig {
  baseUrl: string
  timeout: number
  provider: string
}

export interface PostOptions {
  skipAuth?: boolean
}

const REDACTED_KEYS = new Set(['authorization', 'apikey', 'password', 'secret', 'token'])
const TEXT_SUMMARY_KEYS = new Set(['content', 'detail', 'prompt', 'systemmessage', 'text', 'usermessage'])
const BINARY_ARRAY_KEYS = new Set(['images', 'productimages', 'referenceimages', 'urls'])

export class BaseHttp {
  private baseUrl: string
  private timeout: number
  private provider: string
  private authToken: string = ''
  private logger: Logger

  constructor(config: BaseHttpConfig) {
    this.baseUrl = config.baseUrl
    this.timeout = config.timeout
    this.provider = config.provider
    this.logger = new Logger(`HTTP:${config.provider}`)
  }

  setAuthToken(token: string): void {
    this.authToken = token
  }

  setBaseUrl(url: string): void {
    this.baseUrl = url
  }

  hasAuthToken(): boolean {
    return this.authToken.length > 0
  }

  async post<T>(path: string, body: unknown, options?: PostOptions): Promise<T> {
    if (!options?.skipAuth && !this.authToken) {
      throw new ApiError({
        message: `请先在「系统设置」中配置 ${this.provider === 'grasi' ? 'GRASI' : '阿里云'} API 密钥`,
        provider: this.provider,
        endpoint: path,
        retryable: false
      })
    }

    const url = `${this.baseUrl}${path}`
    this.logger.debug(`POST ${path}`, {
      body: this.summarizeForLog(body),
      skipAuth: options?.skipAuth === true
    })

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.timeout)

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(!options?.skipAuth && this.authToken ? { Authorization: `Bearer ${this.authToken}` } : {})
        },
        body: JSON.stringify(body),
        signal: controller.signal
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        const errorText = await response.text().catch(() => '')
        throw new ApiError({
          message: `HTTP ${response.status}: ${response.statusText}`,
          code: response.status,
          provider: this.provider,
          endpoint: path,
          detail: this.toLogString(this.summarizeForLog(errorText, 'detail')),
          retryable: response.status >= 500
        })
      }

      const data = await response.json()
      this.logger.debug(`POST ${path} 响应成功`)
      return data as T

    } catch (error) {
      clearTimeout(timeoutId)

      if (error instanceof ApiError) {
        this.logger.warn(`POST ${path} 失败: HTTP ${error.code}`, { detail: error.detail })
        throw error
      }

      // 超时或网络错误
      const isAbort = (error as Error).name === 'AbortError'
      const err = error as Error & { cause?: unknown }
      this.logger.warn(`POST ${path} 异常: ${err.name} - ${err.message}`, {
        cause: err.cause ? String(err.cause) : undefined
      })
      throw new ApiError({
        message: isAbort ? '请求超时' : `网络错误: ${err.message}`,
        provider: this.provider,
        endpoint: path,
        detail: `${err.name}: ${err.message}${err.cause ? ' / cause=' + String(err.cause) : ''}`,
        retryable: true
      })
    }
  }

  async get<T>(path: string, params?: Record<string, string>): Promise<T> {
    let url = `${this.baseUrl}${path}`
    if (params) {
      const searchParams = new URLSearchParams(params)
      url += `?${searchParams.toString()}`
    }

    this.logger.debug(`GET ${path}`)

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.timeout)

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          ...(this.authToken ? { Authorization: `Bearer ${this.authToken}` } : {})
        },
        signal: controller.signal
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        throw new ApiError({
          message: `HTTP ${response.status}`,
          code: response.status,
          provider: this.provider,
          endpoint: path,
          retryable: response.status >= 500
        })
      }

      return await response.json() as T

    } catch (error) {
      clearTimeout(timeoutId)
      if (error instanceof ApiError) throw error

      throw new ApiError({
        message: `网络错误: ${(error as Error).message}`,
        provider: this.provider,
        endpoint: path,
        retryable: true
      })
    }
  }

  private summarizeForLog(value: unknown, key?: string, depth = 0): unknown {
    if (depth > 3) return '[trimmed]'

    const normalizedKey = key?.trim().toLowerCase()
    if (normalizedKey && REDACTED_KEYS.has(normalizedKey)) {
      return '[redacted]'
    }

    if (typeof value === 'string') {
      return this.summarizeString(value, normalizedKey)
    }

    if (Array.isArray(value)) {
      if (normalizedKey && BINARY_ARRAY_KEYS.has(normalizedKey)) {
        return `[${value.length} item(s)]`
      }
      const sample = value.slice(0, 3).map(item => this.summarizeForLog(item, undefined, depth + 1))
      return value.length > 3 ? [...sample, `...(${value.length - 3} more)`] : sample
    }

    if (value && typeof value === 'object') {
      const summary: Record<string, unknown> = {}
      for (const [childKey, childValue] of Object.entries(value as Record<string, unknown>)) {
        summary[childKey] = this.summarizeForLog(childValue, childKey, depth + 1)
      }
      return summary
    }

    return value
  }

  private summarizeString(value: string, key?: string): string {
    if (key && TEXT_SUMMARY_KEYS.has(key)) {
      return `[text length=${value.length}]`
    }

    if (value.startsWith('data:')) {
      return `[data-url length=${value.length}]`
    }

    if (/^[A-Za-z0-9+/=]+$/.test(value) && value.length > 80) {
      return `[base64 length=${value.length}]`
    }

    return value.length > 120 ? `${value.slice(0, 117)}...` : value
  }

  private toLogString(value: unknown): string {
    if (typeof value === 'string') return value
    try {
      return JSON.stringify(value)
    } catch {
      return String(value)
    }
  }
}
