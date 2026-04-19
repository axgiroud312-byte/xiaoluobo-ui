import { BaseHttp, ApiError } from './base-http'
import { ConfigStore } from '../config-store/store'
import { Logger } from '../logger/logger'
import type { PromptGroup } from '@shared/types/task.types'

// OpenAI 兼容格式的请求
interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>
}

interface ChatCompletionResponse {
  id: string
  choices: Array<{
    message: { role: string; content: string }
    finish_reason: string
  }>
  usage: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
  model: string
}

export class DashScopeService {
  private http: BaseHttp
  private logger: Logger

  constructor(configStore: ConfigStore) {
    this.logger = new Logger('DashScopeService')

    this.http = new BaseHttp({
      baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      timeout: 180000, // 3 分钟：qwen 生成 10 组 JSON 较长，且视觉模型更慢
      provider: 'dashscope'
    })

    const apiKey = configStore.getNestedSetting('apiKeys.dashscope') as string
    if (apiKey) {
      this.http.setAuthToken(apiKey)
    }
  }

  updateApiKey(key: string): void {
    this.http.setAuthToken(key)
  }

  // 模型连通性探测：发一个最小请求，返回是否可用 + 延迟
  async pingModel(model: string, isVision = false): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
    const start = Date.now()
    try {
      const messages: ChatMessage[] = isVision
        ? [{ role: 'user', content: [{ type: 'text', text: 'ping' }] }]
        : [{ role: 'user', content: 'ping' }]
      await this.http.post<ChatCompletionResponse>('/chat/completions', {
        model,
        messages,
        max_tokens: 1,
        enable_thinking: false  // 避免思考模型首 token 超时
      })
      return { ok: true, latencyMs: Date.now() - start }
    } catch (e) {
      return { ok: false, latencyMs: Date.now() - start, error: (e as Error).message }
    }
  }

  // 纯文本生成（无产品图片时生成提示词 / 生成标题）
  async chatCompletion(params: {
    model: string
    systemMessage: string
    userMessage: string
    temperature?: number
  }): Promise<{ content: string; usage: { totalTokens: number } }> {
    this.logger.info('调用文本模型', { model: params.model })

    const messages: ChatMessage[] = [
      { role: 'system', content: params.systemMessage },
      { role: 'user', content: params.userMessage }
    ]

    const response = await this.http.post<ChatCompletionResponse>('/chat/completions', {
      model: params.model,
      messages,
      temperature: params.temperature ?? 0.6,
      // 禁用千问 3.6 系列的思考模式：思考模型非流式调用首 token 常超 60s，
      // 阿里云网关会关连接（表现为 SocketError: other side closed）
      enable_thinking: false
    })

    const content = response.choices?.[0]?.message?.content ?? ''
    this.logger.info('文本生成完成', {
      model: response.model,
      tokens: response.usage?.total_tokens
    })

    return {
      content,
      usage: { totalTokens: response.usage?.total_tokens ?? 0 }
    }
  }

  // 视觉理解（有产品图片时生成提示词）
  async visionCompletion(params: {
    model: string
    systemMessage: string
    userMessage: string
    images: string[] // base64 编码的图片
    temperature?: number
  }): Promise<{ content: string; usage: { totalTokens: number } }> {
    this.logger.info('调用视觉模型', { model: params.model, imageCount: params.images.length })

    // 构建多模态 user message
    const contentParts: Array<{ type: string; text?: string; image_url?: { url: string } }> = []

    // 先放图片
    for (const img of params.images) {
      contentParts.push({
        type: 'image_url',
        image_url: { url: img }
      })
    }

    // 再放文本
    contentParts.push({
      type: 'text',
      text: params.userMessage
    })

    const messages: ChatMessage[] = [
      { role: 'system', content: params.systemMessage },
      { role: 'user', content: contentParts }
    ]

    const response = await this.http.post<ChatCompletionResponse>('/chat/completions', {
      model: params.model,
      messages,
      temperature: params.temperature ?? 0.6,
      enable_thinking: false  // 视觉模型同理
    })

    const content = response.choices?.[0]?.message?.content ?? ''
    this.logger.info('视觉生成完成', { tokens: response.usage?.total_tokens })

    return {
      content,
      usage: { totalTokens: response.usage?.total_tokens ?? 0 }
    }
  }

  // 解析模型返回的10组JSON提示词
  parsePromptGroups(rawText: string): PromptGroup[] {
    const groups: PromptGroup[] = []

    // 按空行分隔（模板约定用 \n 分隔）
    const segments = rawText.split(/\n\s*\n/).filter(s => s.trim())

    for (const segment of segments) {
      // 清理可能的 markdown 代码块标记和分隔符
      const cleaned = segment
        .replace(/^```json\s*/gm, '')
        .replace(/^```\s*/gm, '')
        .replace(/\\n\s*$/gm, '')
        .trim()

      if (!cleaned || cleaned === '\\n') continue

      try {
        const parsed = JSON.parse(cleaned)
        groups.push(this.normalizeGroup(parsed))
      } catch {
        // 尝试修复常见 JSON 问题
        try {
          // 移除尾部多余逗号
          const fixed = cleaned.replace(/,\s*([\]}])/g, '$1')
          const parsed = JSON.parse(fixed)
          groups.push(this.normalizeGroup(parsed))
        } catch {
          this.logger.warn('无法解析提示词组，跳过', { segment: cleaned.slice(0, 100) })
        }
      }
    }

    this.logger.info(`成功解析 ${groups.length} 组提示词`)
    return groups
  }

  // 标准化字段名（API返回的是 snake_case，转为 camelCase）
  private normalizeGroup(raw: Record<string, unknown>): PromptGroup {
    const textAttrs = (raw.text_attributes ?? raw.textAttributes ?? {}) as Record<string, string>

    return {
      slideNumber: (raw.slide_number ?? raw.slideNumber ?? 0) as number,
      pageAttribute: (raw.page_attribute ?? raw.pageAttribute ?? '') as string,
      mainTitle: (raw.main_title ?? raw.mainTitle ?? '') as string,
      subtitleText: (raw.subtitle_text ?? raw.subtitleText ?? '') as string,
      colorTone: (raw.color_tone ?? raw.colorTone ?? '') as string,
      textAttributes: {
        headlineFont: textAttrs.headline_font ?? textAttrs.headlineFont ?? '',
        bodyFont: textAttrs.body_font ?? textAttrs.bodyFont ?? '',
        headlineSize: textAttrs.headline_size ?? textAttrs.headlineSize ?? '',
        textColor: textAttrs.text_color ?? textAttrs.textColor ?? '',
        textAlignment: textAttrs.text_alignment ?? textAttrs.textAlignment ?? 'center'
      },
      designStyle: (raw.design_style ?? raw.designStyle ?? '') as string,
      visualPresentation: (raw.visual_presentation ?? raw.visualPresentation ?? '') as string
    }
  }
}
