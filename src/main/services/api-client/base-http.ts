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

  async post<T>(path: string, body: unknown): Promise<T> {
    if (!this.authToken) {
      throw new ApiError({
        message: `请先在「系统设置」中配置 ${this.provider === 'grasi' ? 'GRASI' : '阿里云'} API 密钥`,
        provider: this.provider,
        endpoint: path,
        retryable: false
      })
    }

    const url = `${this.baseUrl}${path}`
    this.logger.debug(`POST ${path}`, { body: typeof body === 'string' ? '(string)' : body })

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.timeout)

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.authToken ? { Authorization: `Bearer ${this.authToken}` } : {})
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
          detail: errorText,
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
}
