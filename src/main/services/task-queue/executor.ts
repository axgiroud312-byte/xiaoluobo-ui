import { readFile } from 'fs/promises'
import { extname, join } from 'path'
import { TaskQueue } from './queue'
import { GrasiService } from '../api-client/grasi.service'
import { DashScopeService } from '../api-client/dashscope.service'
import { OutputWriter } from '../file-manager/output-writer'
import { ImageDownloader } from '../file-manager/image-downloader'
import { RetryManager } from '../retry/retry-manager'
import { ConfigStore } from '../config-store/store'
import { Logger } from '../logger/logger'
import { getPlatformPaths } from '../../platform/paths'
import type {
  TaskInfo, TaskProgress, TaskResult, TaskError,
  PromptGroup, Checkpoint, TrialGenerateParams
} from '@shared/types/task.types'
import { DESIGN_CATEGORIES } from '@shared/constants/design-styles'

type ProgressCallback = (progress: TaskProgress) => void
type CompleteCallback = (result: TaskResult) => void
type ErrorCallback = (error: TaskError) => void
type ImageSavedCallback = (info: { taskId: string; path: string; name: string }) => void

export class TaskExecutor {
  private queue: TaskQueue
  private grasi: GrasiService
  private dashScope: DashScopeService
  private outputWriter: OutputWriter
  private downloader: ImageDownloader
  private retryManager: RetryManager
  private configStore: ConfigStore
  private logger: Logger

  private paused = false
  private cancelled = false
  private running = false

  private progressCallbacks: ProgressCallback[] = []
  private completeCallbacks: CompleteCallback[] = []
  private errorCallbacks: ErrorCallback[] = []
  private imageSavedCallbacks: ImageSavedCallback[] = []

  // 用户选择的提示词组（通过 IPC 从渲染进程传入）
  private pendingGroupSelection: ((ids: number[]) => void) | null = null

  constructor(
    queue: TaskQueue,
    grasi: GrasiService,
    dashScope: DashScopeService,
    configStore: ConfigStore
  ) {
    this.queue = queue
    this.grasi = grasi
    this.dashScope = dashScope
    this.configStore = configStore
    this.outputWriter = new OutputWriter()
    this.downloader = new ImageDownloader()
    this.retryManager = new RetryManager()
    this.logger = new Logger('TaskExecutor')
  }

  onProgress(cb: ProgressCallback): void { this.progressCallbacks.push(cb) }
  onComplete(cb: CompleteCallback): void { this.completeCallbacks.push(cb) }
  onError(cb: ErrorCallback): void { this.errorCallbacks.push(cb) }
  onImageSaved(cb: ImageSavedCallback): void { this.imageSavedCallbacks.push(cb) }

  private emitImageSaved(info: { taskId: string; path: string; name: string }): void {
    for (const cb of this.imageSavedCallbacks) cb(info)
  }

  // 获取 RetryManager，供 IPC 层注册模型切换回调
  getRetryManager(): RetryManager { return this.retryManager }

  // 设置用户选择的提示词组（由 IPC handler 调用）
  resolveGroupSelection(ids: number[]): void {
    if (this.pendingGroupSelection) {
      this.pendingGroupSelection(ids)
      this.pendingGroupSelection = null
    }
  }

  // ── 主执行入口 ──
  async runAll(): Promise<void> {
    if (this.running) return
    this.running = true
    this.paused = false
    this.cancelled = false

    this.logger.info('开始执行全部任务')

    let outerIndex = 0
    const totalTasks = this.queue.pendingCount

    try {
      while (this.queue.pendingCount > 0 && !this.cancelled) {
        if (this.paused) break

        const task = this.queue.dequeue()
        if (!task) break

        outerIndex++

        try {
          await this.executeTask(task, outerIndex, totalTasks)
        } catch (error) {
          this.queue.fail(task.id, (error as Error).message)
          this.emitError({
            taskId: task.id,
            phase: 'execution',
            message: (error as Error).message,
            retryable: false
          })
        }
      }
    } finally {
      this.running = false
      this.logger.info('全部任务执行结束')
    }
  }

  // 暂停
  pause(): void {
    this.paused = true
    this.logger.info('执行已暂停')
  }

  // 恢复：如果有检查点，从断点继续
  async resume(): Promise<void> {
    this.paused = false
    this.cancelled = false

    const checkpoint = this.configStore.getCheckpoint()
    if (checkpoint) {
      this.logger.info('检测到检查点，从断点恢复', {
        taskId: checkpoint.taskId,
        inner: checkpoint.innerIndex,
        group: checkpoint.groupIndex,
        seq: checkpoint.imageSequence
      })

      const task = this.queue.getTask(checkpoint.taskId)
      if (task) {
        this.running = true
        try {
          await this.executeTask(task, checkpoint.outerIndex, 1, {
            startInner: checkpoint.innerIndex,
            startGroup: checkpoint.groupIndex,
            startSeq: checkpoint.imageSequence,
            cachedGroups: checkpoint.promptGroups ?? []
          })
        } catch (error) {
          this.queue.fail(task.id, (error as Error).message)
          this.emitError({
            taskId: task.id,
            phase: 'resume',
            message: (error as Error).message,
            retryable: false
          })
        } finally {
          this.configStore.setCheckpoint(null)
          this.running = false
        }
      } else {
        this.logger.warn('检查点对应的任务不存在，清除检查点')
        this.configStore.setCheckpoint(null)
      }
    }

    // 继续执行剩余的 pending 任务
    await this.runAll()
  }

  // 取消
  cancel(): void {
    this.cancelled = true
    this.paused = false
  }

  // 试生成：用指定配置生成1张预览图
  async trialGenerate(params: TrialGenerateParams): Promise<string> {
    this.logger.info('试生成开始')

    const prompt = `根据以下要求生产跨境电商详情页主图：${JSON.stringify(params.promptGroup)}`

    // 将本地图片转为 base64
    const base64Images = await this.loadImagesAsBase64(params.referenceImages)

    const { result } = await this.retryManager.executeWithRetry(
      async (model) => {
        const taskId = await this.grasi.submitImage({
          model,
          prompt,
          aspectRatio: params.aspectRatio,
          imageSize: params.imageSize,
          referenceImages: base64Images
        })
        return this.grasi.pollResult(taskId)
      },
      'image',
      params.imageModel
    )

    if (result.status === 'failed') {
      throw new Error(`试生成失败: ${result.failureReason}`)
    }

    // 下载到临时目录
    const tmpPath = join(getPlatformPaths().getTempDir(), `trial-${Date.now()}.png`)
    await this.downloader.downloadToFile(result.imageUrls[0], tmpPath)

    this.logger.info('试生成完成', { path: tmpPath })
    return tmpPath
  }

  // 预估费用
  async estimateCost(): Promise<{ estimatedCredits: number; currentBalance: number; sufficient: boolean; breakdown: any[] }> {
    const tasks = this.queue.getAll().filter(t => t.status === 'pending')
    // 有 token 优先查账户总池；否则回退 APIKey 额度（无限制密钥恒为 0）
    let balance = 0
    try {
      balance = await this.grasi.getAccountCredits()
    } catch {
      try { balance = await this.grasi.getBalance() } catch { balance = 0 }
    }

    const { MODEL_CREDITS, DEFAULT_CREDITS_PER_IMAGE } = await import('@shared/constants/models')

    const breakdown = tasks.map(t => {
      const groupCount = t.config.selectedGroupIds?.length ?? 10
      const imageCount = t.config.runCount * groupCount
      const unitPrice = MODEL_CREDITS[t.config.imageModel] ?? DEFAULT_CREDITS_PER_IMAGE
      return {
        taskId: t.id,
        productNumber: t.config.productNumber,
        imageCount,
        credits: imageCount * unitPrice
      }
    })

    const total = breakdown.reduce((sum, b) => sum + b.credits, 0)

    return {
      estimatedCredits: total,
      currentBalance: balance,
      sufficient: balance >= total,
      breakdown
    }
  }

  // 断点恢复参数
  private resumePoint?: {
    startInner: number
    startGroup: number
    startSeq: number
    cachedGroups: PromptGroup[]
  }

  // ── 单个任务执行 ──
  private async executeTask(
    task: TaskInfo,
    outerIndex: number,
    totalTasks: number,
    resumeFrom?: { startInner: number; startGroup: number; startSeq: number; cachedGroups: PromptGroup[] }
  ): Promise<void> {
    const config = task.config
    const basePath = this.configStore.getNestedSetting('output.basePath') as string

    // 创建外层任务目录
    const taskDir = await this.outputWriter.initTaskDir(basePath, config.productNumber, outerIndex)

    // 将产品图片转为 base64
    const base64Images = await this.loadImagesAsBase64(config.productImages)

    // 加载语言模板
    const template = await this.loadLanguageTemplate(config.language)

    let selectedGroups: PromptGroup[] = resumeFrom?.cachedGroups ?? []
    let titlePromise: Promise<string[]> | null = null

    // ── 标题生成（并行启动，恢复时跳过） ──
    if (config.titleConfig.platform && !resumeFrom) {
      titlePromise = this.generateTitles(config)
      // 预挂 handler 防止主流程提前抛错时这个并行 promise 变成 UnhandledPromiseRejection
      // 真实错误由下方 `await titlePromise` 的 try/catch 处理
      titlePromise.catch(() => {})
    }

    const startInner = resumeFrom?.startInner ?? 1

    if (resumeFrom) {
      this.logger.info(`从断点恢复：内层循环=${startInner}，组=${resumeFrom.startGroup}，序号=${resumeFrom.startSeq}`)
    }

    for (let inner = startInner; inner <= config.runCount; inner++) {
      if (this.paused || this.cancelled) break

      // 创建内层迭代目录
      const iterDir = await this.outputWriter.initIterationDir(
        taskDir, config.productNumber, outerIndex, inner
      )

      // 确定设计风格
      let style = config.designStyle.style ?? config.designStyle.category
      if (config.randomStyle) {
        style = this.pickRandomStyle(config.designStyle.category)
      }

      // 生成提示词（首次或随机风格时，但恢复时有缓存则跳过）
      const needPrompt = (inner === 1 || config.randomStyle) && selectedGroups.length === 0
      if (needPrompt) {
        const userMessage = `产品名称：${config.productName}\n设计风格：${style}\n产品参数：${config.productParams}`

        this.emitProgress({
          taskId: task.id,
          phase: 'prompt-generation',
          outerLoop: { current: outerIndex, total: totalTasks },
          innerLoop: { current: inner, total: config.runCount },
          currentGroup: { current: 0, total: 0 },
          overallPercent: 0,
          message: '正在生成提示词...'
        })

        let response: { content: string }

        if (base64Images.length > 0) {
          response = await this.dashScope.visionCompletion({
            model: config.visionModel,
            systemMessage: template,
            userMessage,
            images: base64Images
          })
        } else {
          response = await this.dashScope.chatCompletion({
            model: config.textModel,
            systemMessage: template,
            userMessage
          })
        }

        const promptGroups = this.dashScope.parsePromptGroups(response.content)

        // 首次迭代：需要用户选择提示词组
        if (inner === 1 && !config.selectedGroupIds) {
          // 通过回调通知前端显示提示词组
          // 在实际实现中，这里会通过 IPC 事件通知渲染进程
          // 目前使用默认全选
          selectedGroups = promptGroups
          config.selectedGroupIds = promptGroups.map(g => g.slideNumber)
        } else {
          // 过滤出用户选择的组
          const selectedIds = config.selectedGroupIds ?? promptGroups.map(g => g.slideNumber)
          selectedGroups = promptGroups.filter(g => selectedIds.includes(g.slideNumber))
        }
      }

      // ── 生成图片 ──
      // 恢复时跳过已完成的组，使用保存的序号
      const isResumeIteration = resumeFrom && inner === startInner
      let imageSeq = isResumeIteration ? resumeFrom!.startSeq : this.outputWriter.getNextSequence(iterDir)
      const startGi = isResumeIteration ? resumeFrom!.startGroup : 0

      for (let gi = startGi; gi < selectedGroups.length; gi++) {
        if (this.paused || this.cancelled) break

        const group = selectedGroups[gi]
        const prompt = `根据以下要求生产跨境电商详情页主图：${JSON.stringify(group)}`

        this.emitProgress({
          taskId: task.id,
          phase: 'image-generation',
          outerLoop: { current: outerIndex, total: totalTasks },
          innerLoop: { current: inner, total: config.runCount },
          currentGroup: { current: gi + 1, total: selectedGroups.length },
          overallPercent: this.calcPercent(outerIndex, totalTasks, inner, config.runCount, gi + 1, selectedGroups.length),
          message: `正在生成第 ${gi + 1}/${selectedGroups.length} 张图片（任务 ${outerIndex}/${totalTasks}，第 ${inner} 次循环）`
        })

        try {
          const { result } = await this.retryManager.executeWithRetry(
            async (model) => {
              const drawTaskId = await this.grasi.submitImage({
                model,
                prompt,
                aspectRatio: config.aspectRatio,
                imageSize: config.imageSize,
                referenceImages: base64Images
              })
              return this.grasi.pollResult(drawTaskId)
            },
            'image',
            config.imageModel
          )

          if (result.status === 'succeeded') {
            const savedPaths = await this.downloader.downloadAll(result.imageUrls, iterDir, imageSeq)
            imageSeq += result.imageUrls.length
            // 每张图下载完成 emit 一次，UI 端可实时追加到预览档案馆
            for (const p of savedPaths) {
              this.emitImageSaved({ taskId: task.id, path: p, name: p.split('/').pop() ?? '' })
            }
          }

          // 保存检查点
          this.configStore.setCheckpoint({
            taskId: task.id,
            outerIndex,
            innerIndex: inner,
            groupIndex: gi + 1,
            imageSequence: imageSeq,
            promptGroups: selectedGroups,
            savedAt: Date.now()
          })

        } catch (error) {
          this.logger.warn(`图片生成失败 (gi=${gi + 1}/${selectedGroups.length}): ${(error as Error).message}`)
          this.emitError({
            taskId: task.id,
            phase: 'image-generation',
            message: (error as Error).message,
            model: config.imageModel,
            retryable: false
          })
        }
      }
    }

    // 等待标题生成完成并保存
    if (titlePromise) {
      try {
        const titles = await titlePromise
        await this.outputWriter.saveTitles(taskDir, titles)
      } catch (error) {
        this.logger.warn('标题生成失败', { error: (error as Error).message })
      }
    }

    // 清除检查点
    this.configStore.setCheckpoint(null)

    // 标记完成
    this.queue.complete(task.id, taskDir)

    const result: TaskResult = {
      taskId: task.id,
      outputPath: taskDir,
      imageCount: selectedGroups.length * config.runCount,
      titles: [],
      duration: Date.now() - (task.startedAt ?? Date.now())
    }

    for (const cb of this.completeCallbacks) cb(result)
  }

  // ── 辅助方法 ──

  // 加载产品图片为 base64
  private async loadImagesAsBase64(paths: string[]): Promise<string[]> {
    const results: string[] = []
    for (const p of paths) {
      try {
        const buffer = await readFile(p)
        const ext = extname(p).slice(1).toLowerCase()
        const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`
        results.push(`data:${mime};base64,${buffer.toString('base64')}`)
      } catch (error) {
        this.logger.warn('读取图片失败', { path: p })
      }
    }
    return results
  }

  // 加载语言模板文件
  private async loadLanguageTemplate(language: string): Promise<string> {
    const templateMap: Record<string, string> = {
      en: 'en.txt',
      ru: 'ru.txt',
      es: 'es.txt'
    }
    const fileName = templateMap[language] ?? 'en.txt'

    // 开发环境从项目根目录读取，生产环境从 resources 读取
    const paths = getPlatformPaths()
    const resources = paths.getResourcesDir()
    const basePaths = [
      join(paths.getAppRoot(), 'templates', fileName),
      resources ? join(resources, 'templates', fileName) : null
    ].filter(Boolean) as string[]

    for (const p of basePaths) {
      try {
        return await readFile(p, 'utf-8')
      } catch { /* 尝试下一个路径 */ }
    }

    this.logger.error('语言模板文件未找到', undefined, { language })
    return ''
  }

  // 生成标题（并行任务）
  private async generateTitles(config: TaskInfo['config']): Promise<string[]> {
    const tc = config.titleConfig
    const prompt = `你是一位专业的电商运营大师，需要根据提供的信息生成符合要求的产品上架链接标题。

以下是相关信息：
<产品名称>${config.productName}</产品名称>
<电商平台>${tc.platform}</电商平台>
<受众地区>${tc.region}</受众地区>
<标题数量>${tc.titleCount}</标题数量>
<标题字符数>${tc.titleCharLimit}</标题字符数>

生成标题时，请严格遵循以下规则：
1. 标题需符合对应电商平台的流行趋势和高搜索率关键词特点。
2. 标题必须包含产品核心信息，与产品高度相关。
3. 标题需使用受众地区的语言，确保目标用户能够理解。
4. 标题不得包含任何违规内容。
5. 标题中不得出现标点符号和特殊字符。
6. 所有生成的标题不得重复。
7. 每条标题的字符数量需严格符合要求。

请生成${tc.titleCount}条符合要求的标题，每条标题单独一行，直接输出结果。`

    const response = await this.dashScope.chatCompletion({
      model: config.textModel,
      systemMessage: 'You are a helpful assistant.',
      userMessage: prompt
    })

    // 按行拆分，过滤空行
    return response.content
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
  }

  // 从类目中随机抽取风格
  private pickRandomStyle(category: string): string {
    const cat = DESIGN_CATEGORIES.find(c => c.name === category)
    if (!cat || cat.styles.length === 0) {
      this.logger.warn('未找到类目风格列表，使用类目名', { category })
      return category
    }
    const idx = Math.floor(Math.random() * cat.styles.length)
    const style = cat.styles[idx]
    this.logger.info('随机抽取风格', { category, style })
    return style
  }

  // 计算总进度百分比
  private calcPercent(
    outerCur: number, outerTotal: number,
    innerCur: number, innerTotal: number,
    groupCur: number, groupTotal: number
  ): number {
    const totalSteps = outerTotal * innerTotal * groupTotal
    const currentStep = ((outerCur - 1) * innerTotal * groupTotal)
      + ((innerCur - 1) * groupTotal)
      + groupCur
    return Math.round((currentStep / totalSteps) * 100)
  }

  private emitProgress(progress: TaskProgress): void {
    for (const cb of this.progressCallbacks) cb(progress)
  }

  private emitError(error: TaskError): void {
    for (const cb of this.errorCallbacks) cb(error)
  }
}
