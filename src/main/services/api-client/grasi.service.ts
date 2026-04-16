import { BaseHttp, ApiError } from './base-http'
import { ConfigStore } from '../config-store/store'
import { Logger } from '../logger/logger'
import { MODEL_ENDPOINT_MAP } from '@shared/constants/models'

// nano-banana 接口响应
interface NanoBananaSubmitResponse {
  code: number
  msg: string
  data: { id: string }
}

// 结果查询响应
interface DrawResultResponse {
  code: number
  msg: string
  data: {
    id: string
    results: Array<{ url: string; content?: string; width?: number; height?: number }>
    progress: number
    status: 'running' | 'succeeded' | 'failed'
    failure_reason: string
    error: string
  }
}

// 余额响应
interface CreditsResponse {
  code: number
  msg: string
  data: { credits: number }
}

export interface DrawResult {
  id: string
  imageUrls: string[]
  status: 'succeeded' | 'failed'
  failureReason?: string
}

export interface PollOptions {
  intervalMs?: number
  longIntervalMs?: number
  longThresholdMs?: number
  timeoutMs?: number
}

export class GrasiService {
  private http: BaseHttp
  private configStore: ConfigStore
  private logger: Logger

  constructor(configStore: ConfigStore) {
    this.configStore = configStore
    this.logger = new Logger('GrasiService')

    // 根据节点配置选择 baseUrl
    const node = configStore.getNestedSetting('network.grasiNode') as string
    const baseUrl = node === 'overseas'
      ? 'https://grsaiapi.com'
      : 'https://grsai.dakka.com.cn'

    this.http = new BaseHttp({
      baseUrl,
      timeout: 30000,
      provider: 'grasi'
    })

    // 设置 API Key
    const apiKey = configStore.getNestedSetting('apiKeys.grasi') as string
    if (apiKey) {
      this.http.setAuthToken(apiKey)
    }
  }

  // 更新 API Key（设置页面修改后调用）
  updateApiKey(key: string): void {
    this.http.setAuthToken(key)
  }

  // 提交 nano-banana 生图任务
  async submitNanoBanana(params: {
    model: string
    prompt: string
    aspectRatio?: string
    imageSize?: string
    urls?: string[]
  }): Promise<string> {
    this.logger.info('提交 nano-banana 生图任务', { model: params.model })

    const response = await this.http.post<NanoBananaSubmitResponse>('/v1/draw/nano-banana', {
      model: params.model,
      prompt: params.prompt,
      aspectRatio: params.aspectRatio ?? 'auto',
      imageSize: params.imageSize ?? '1K',
      urls: params.urls ?? [],
      webHook: '-1' // 获取任务ID模式
    })

    if (response.code !== 0) {
      throw new ApiError({
        message: `提交失败: ${response.msg}`,
        code: response.code,
        provider: 'grasi',
        endpoint: '/v1/draw/nano-banana'
      })
    }

    this.logger.info('任务已提交', { taskId: response.data.id })
    return response.data.id
  }

  // 提交 GPT Image 生图任务
  async submitGptImage(params: {
    model: string
    prompt: string
    size?: string
    variants?: number
    urls?: string[]
  }): Promise<string> {
    this.logger.info('提交 GPT Image 生图任务', { model: params.model })

    const response = await this.http.post<NanoBananaSubmitResponse>('/v1/draw/completions', {
      model: params.model,
      prompt: params.prompt,
      size: params.size ?? '1:1',
      variants: params.variants ?? 1,
      urls: params.urls ?? [],
      webHook: '-1'
    })

    if (response.code !== 0) {
      throw new ApiError({
        message: `提交失败: ${response.msg}`,
        code: response.code,
        provider: 'grasi',
        endpoint: '/v1/draw/completions'
      })
    }

    return response.data.id
  }

  // 统一生图接口：根据模型名自动选择端点
  async submitImage(params: {
    model: string
    prompt: string
    aspectRatio: string
    imageSize: string
    referenceImages: string[]
  }): Promise<string> {
    const endpoint = MODEL_ENDPOINT_MAP[params.model] ?? 'nano-banana'

    if (endpoint === 'gpt-image') {
      return this.submitGptImage({
        model: params.model,
        prompt: params.prompt,
        size: params.aspectRatio,
        urls: params.referenceImages
      })
    }

    return this.submitNanoBanana({
      model: params.model,
      prompt: params.prompt,
      aspectRatio: params.aspectRatio,
      imageSize: params.imageSize,
      urls: params.referenceImages
    })
  }

  // 轮询任务结果
  async pollResult(taskId: string, options?: PollOptions): Promise<DrawResult> {
    const intervalMs = options?.intervalMs ?? 3000
    const longIntervalMs = options?.longIntervalMs ?? 5000
    const longThresholdMs = options?.longThresholdMs ?? 60000
    const timeoutMs = options?.timeoutMs ?? 120000

    const startTime = Date.now()
    let currentInterval = intervalMs

    while (true) {
      const elapsed = Date.now() - startTime

      if (elapsed > timeoutMs) {
        throw new ApiError({
          message: '轮询超时',
          provider: 'grasi',
          endpoint: '/v1/draw/result',
          retryable: true
        })
      }

      // 60秒后切换到长间隔
      if (elapsed > longThresholdMs) {
        currentInterval = longIntervalMs
      }

      const response = await this.http.post<DrawResultResponse>('/v1/draw/result', {
        id: taskId
      })

      if (response.code === -22) {
        throw new ApiError({
          message: '任务不存在',
          code: -22,
          provider: 'grasi',
          endpoint: '/v1/draw/result',
          retryable: false
        })
      }

      const data = response.data

      if (data.status === 'succeeded') {
        this.logger.info('生图成功', { taskId, imageCount: data.results.length })
        return {
          id: data.id,
          imageUrls: data.results.map(r => r.url),
          status: 'succeeded'
        }
      }

      if (data.status === 'failed') {
        this.logger.warn('生图失败', { taskId, reason: data.failure_reason })
        return {
          id: data.id,
          imageUrls: [],
          status: 'failed',
          failureReason: data.failure_reason || data.error
        }
      }

      // 仍在运行，等待后再次查询
      await new Promise(resolve => setTimeout(resolve, currentInterval))
    }
  }

  // 查询余额
  async getBalance(): Promise<number> {
    try {
      const apiKey = this.configStore.getNestedSetting('apiKeys.grasi') as string
      const response = await this.http.post<CreditsResponse>('/client/openapi/getAPIKeyCredits', {
        apiKey
      })
      return response.data?.credits ?? 0
    } catch {
      this.logger.warn('查询余额失败')
      return 0
    }
  }
}
