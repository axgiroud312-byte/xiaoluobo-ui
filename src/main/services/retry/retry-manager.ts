import { Logger } from '../logger/logger'
import { ApiError } from '../api-client/base-http'
import { IMAGE_MODEL_CHAIN, TEXT_MODEL_CHAIN, VISION_MODEL_CHAIN } from '@shared/constants/models'
import type { ModelSwitchInfo } from '@shared/types/task.types'

type ModelType = 'image' | 'text' | 'vision'

const CHAINS: Record<ModelType, readonly string[]> = {
  image: IMAGE_MODEL_CHAIN,
  text: TEXT_MODEL_CHAIN,
  vision: VISION_MODEL_CHAIN
}

// 同一模型连续失败2次后切换
const MAX_FAILURES_BEFORE_SWITCH = 2

export class RetryManager {
  private failureCounts: Map<string, number> = new Map()
  private logger: Logger
  private onSwitchCallbacks: Array<(info: ModelSwitchInfo) => void> = []

  constructor() {
    this.logger = new Logger('RetryManager')
  }

  // 注册模型切换回调
  onModelSwitched(callback: (info: ModelSwitchInfo) => void): void {
    this.onSwitchCallbacks.push(callback)
  }

  // 带重试和模型切换的执行
  async executeWithRetry<T>(
    fn: (model: string) => Promise<T>,
    type: ModelType,
    startModel: string
  ): Promise<{ result: T; usedModel: string }> {
    const chain = CHAINS[type]
    let currentModelIndex = chain.indexOf(startModel)
    if (currentModelIndex === -1) currentModelIndex = 0

    let currentModel = chain[currentModelIndex]

    while (true) {
      try {
        const result = await fn(currentModel)
        // 成功：重置该模型的失败计数
        this.failureCounts.set(currentModel, 0)
        return { result, usedModel: currentModel }

      } catch (error) {
        const isRetryable = error instanceof ApiError ? error.retryable : true
        if (!isRetryable) throw error

        // 增加失败计数
        const count = (this.failureCounts.get(currentModel) ?? 0) + 1
        this.failureCounts.set(currentModel, count)

        this.logger.warn(`${currentModel} 失败 ${count}/${MAX_FAILURES_BEFORE_SWITCH}`, {
          error: (error as Error).message
        })

        if (count >= MAX_FAILURES_BEFORE_SWITCH) {
          // 尝试切换到下一个模型
          const nextIndex = currentModelIndex + 1
          if (nextIndex >= chain.length) {
            // 所有模型都耗尽
            this.logger.error('所有模型都已尝试，全部失败')
            throw new ApiError({
              message: `所有${type}模型均已尝试失败`,
              provider: type === 'image' ? 'grasi' : 'dashscope',
              endpoint: '',
              retryable: false
            })
          }

          const fromModel = currentModel
          currentModelIndex = nextIndex
          currentModel = chain[currentModelIndex]
          this.failureCounts.set(currentModel, 0)

          const switchInfo: ModelSwitchInfo = {
            type,
            fromModel,
            toModel: currentModel,
            reason: `${fromModel} 连续失败 ${MAX_FAILURES_BEFORE_SWITCH} 次`,
            consecutiveFailures: count
          }

          this.logger.info('切换模型', switchInfo)

          // 通知前端
          for (const cb of this.onSwitchCallbacks) {
            cb(switchInfo)
          }
        } else {
          // 未达到切换阈值，等待后重试（指数退避：1秒→2秒）
          const delay = count * 1000
          this.logger.debug(`等待 ${delay}ms 后重试`)
          await new Promise(resolve => setTimeout(resolve, delay))
        }
      }
    }
  }

  // 重置指定类型的失败计数
  resetFailureCount(type: ModelType): void {
    for (const model of CHAINS[type]) {
      this.failureCounts.delete(model)
    }
  }

  // 重置全部
  resetAll(): void {
    this.failureCounts.clear()
  }
}
