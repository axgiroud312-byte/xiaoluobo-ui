import { readFile, appendFile } from 'fs/promises'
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
import { getSystemTemplateReadPaths, getSystemTemplateFileName } from '../template/system-template-paths'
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
  private currentTaskId: string | null = null
  private cancelledTaskIds = new Set<string>()

  private progressCallbacks: ProgressCallback[] = []
  private completeCallbacks: CompleteCallback[] = []
  private allCompleteCallbacks: Array<() => void> = []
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
  onAllComplete(cb: () => void): void { this.allCompleteCallbacks.push(cb) }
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
        this.currentTaskId = task.id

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
        } finally {
          this.finishTask(task.id)
        }
      }
    } finally {
      this.running = false
      this.logger.info('全部任务执行结束')
      // 触发"全部完成"事件，让 UI 正确重置 isRunning
      for (const cb of this.allCompleteCallbacks) cb()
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
      if (task && task.status !== 'cancelled') {
        this.running = true
        this.currentTaskId = task.id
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
          this.running = false
          this.finishTask(task.id)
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

  cancelTask(taskId: string): void {
    this.cancelledTaskIds.add(taskId)
    this.clearCheckpointForTask(taskId)
    this.logger.info('已请求取消任务', {
      id: taskId,
      running: this.currentTaskId === taskId
    })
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

    if (this.isTaskCancelled(task.id)) {
      this.clearCheckpointForTask(task.id)
      return
    }

    // 创建外层任务目录
    const taskDir = await this.outputWriter.initTaskDir(basePath, config.productNumber, outerIndex)

    // 同一批本地图片需要喂给两个不同协议：
    // 1. GRASI 生图接口使用纯 base64
    // 2. DashScope OpenAI 兼容视觉接口要求 data URL
    const referenceImages = await this.loadImagesAsBase64(config.productImages)
    const promptImages = await this.loadImagesAsDataUrls(config.productImages)

    // 加载语言模板
    const template = await this.loadLanguageTemplate(config.language)

    let selectedGroups: PromptGroup[] = resumeFrom?.cachedGroups ?? []
    let titlePromise: Promise<string[]> | null = null
    let savedCount = 0  // 实际成功保存的图片数（Bug E 修复）

    // ── 标题生成（并行启动，恢复时跳过） ──
    if (config.titleConfig.platform && !resumeFrom) {
      const titleTemplate = await this.loadRequiredLanguageTemplate('title', '标题模板')
      titlePromise = this.generateTitles(config, titleTemplate)
      // 预挂 handler 防止主流程提前抛错时这个并行 promise 变成 UnhandledPromiseRejection
      // 真实错误由下方 `await titlePromise` 的 try/catch 处理
      titlePromise.catch(() => {})
    }

    const startInner = resumeFrom?.startInner ?? 1

    if (resumeFrom) {
      this.logger.info(`从断点恢复：内层循环=${startInner}，组=${resumeFrom.startGroup}，序号=${resumeFrom.startSeq}`)
    }

    for (let inner = startInner; inner <= config.runCount; inner++) {
      if (this.paused || this.shouldStopTask(task.id)) break

      // 创建内层迭代目录
      const iterDir = await this.outputWriter.initIterationDir(
        taskDir, config.productNumber, outerIndex, inner
      )

      // 确定设计风格
      let style = config.designStyle.style ?? config.designStyle.category
      if (config.randomStyle) {
        style = this.pickRandomStyle(config.designStyle.category, config.randomStyleScope)
      }

      // 生成提示词：首次迭代必须生成；随机风格模式每次循环都要重新生成（因为风格不同）
      // 恢复时若有缓存（cachedGroups），仅第一次迭代跳过生成
      const hasCache = resumeFrom && inner === resumeFrom.startInner && resumeFrom.cachedGroups.length > 0
      const needPrompt = !hasCache && (inner === 1 || config.randomStyle)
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

        if (promptImages.length > 0) {
          response = await this.dashScope.visionCompletion({
            model: config.visionModel,
            systemMessage: template,
            userMessage,
            images: promptImages
          })
        } else {
          response = await this.dashScope.chatCompletion({
            model: config.textModel,
            systemMessage: template,
            userMessage
          })
        }

        if (this.shouldStopTask(task.id)) break

        const promptGroups = this.normalizeColorTone(this.dashScope.parsePromptGroups(response.content))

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
        if (this.paused || this.shouldStopTask(task.id)) break

        const group = selectedGroups[gi]
        // 将视觉呈现方案前置，让图片模型优先读取最重要的内容；颜色紧跟其后形成强约束
        const prompt = [
          group.visualPresentation,
          `Design Style: ${group.designStyle}`,
          `Color Palette: ${group.colorTone}`,
          `Page Type: ${group.pageAttribute}`,
          `Headline: "${group.mainTitle}"`,
          `Subtitle: "${group.subtitleText}"`,
          `Font: ${group.textAttributes.headlineFont} (headline), ${group.textAttributes.bodyFont} (body)`,
          `Text Color: ${group.textAttributes.textColor}, Alignment: ${group.textAttributes.textAlignment}`
        ].join('\n')

        this.emitProgress({
          taskId: task.id,
          phase: 'image-generation',
          outerLoop: { current: outerIndex, total: totalTasks },
          innerLoop: { current: inner, total: config.runCount },
          currentGroup: { current: gi + 1, total: selectedGroups.length },
          overallPercent: this.calcPercent(outerIndex, totalTasks, inner, config.runCount, gi + 1, selectedGroups.length),
          message: `正在生成第 ${gi + 1}/${selectedGroups.length} 张图片（任务 ${outerIndex}/${totalTasks}，第 ${inner} 次循环）`
        })

        let timeoutHandle: ReturnType<typeof setTimeout> | null = null
        try {
          const { result } = await Promise.race([
            this.retryManager.executeWithRetry(
              async (model) => {
                const drawTaskId = await this.grasi.submitImage({
                  model,
                  prompt,
                  aspectRatio: config.aspectRatio,
                  imageSize: config.imageSize,
                  referenceImages
                })
                return this.grasi.pollResult(drawTaskId)
              },
              'image',
              config.imageModel
            ),
            new Promise<never>((_, reject) => {
              timeoutHandle = setTimeout(() => reject(new Error('IMAGE_TIMEOUT')), 120_000)
            })
          ])
          if (timeoutHandle) clearTimeout(timeoutHandle)

          if (this.shouldStopTask(task.id)) break

          if (result.status === 'succeeded') {
            const savedPaths = await this.downloader.downloadAll(result.imageUrls, iterDir, imageSeq)
            savedCount += savedPaths.length  // 只计实际下载成功数（Bug E 修复）
            imageSeq += result.imageUrls.length
            // 每张图下载完成 emit 一次，UI 端可实时追加到预览档案馆
            for (const p of savedPaths) {
              this.emitImageSaved({ taskId: task.id, path: p, name: p.split('/').pop() ?? '' })
            }
          }

          if (this.shouldStopTask(task.id)) break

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
          if (timeoutHandle) clearTimeout(timeoutHandle)
          const isTimeout = (error as Error).message === 'IMAGE_TIMEOUT'
          if (isTimeout) {
            // 超时跳过：记录失败信息，继续下一张
            const entry = JSON.stringify({ group: gi + 1, pageAttribute: group.pageAttribute, reason: 'timeout' })
            await appendFile(join(iterDir, 'failed.json'), entry + '\n').catch(() => {})
            this.logger.warn(`图片生成超时，已跳过 (gi=${gi + 1})`, { pageAttribute: group.pageAttribute })
          } else {
            this.logger.warn(`图片生成失败 (gi=${gi + 1}/${selectedGroups.length}): ${(error as Error).message}`)
          }
          this.emitError({
            taskId: task.id,
            phase: 'image-generation',
            message: isTimeout ? `第${gi + 1}张图片生成超时（已跳过）` : (error as Error).message,
            model: config.imageModel,
            retryable: false,
            continues: true
          })
        }
      }
    }

    if (this.isTaskCancelled(task.id)) {
      this.clearCheckpointForTask(task.id)
      this.logger.info('任务已取消，跳过收尾', { id: task.id })
      return
    }

    if (this.cancelled) {
      this.logger.info('执行器已取消，保留检查点并跳过收尾', { id: task.id })
      return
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

    if (this.isTaskCancelled(task.id)) {
      this.clearCheckpointForTask(task.id)
      this.logger.info('任务已取消，跳过完成标记', { id: task.id })
      return
    }

    if (this.cancelled) {
      this.logger.info('执行器已取消，保留检查点并跳过完成标记', { id: task.id })
      return
    }

    // 清除检查点
    this.configStore.setCheckpoint(null)

    // 标记完成
    this.queue.complete(task.id, taskDir)

    const result: TaskResult = {
      taskId: task.id,
      outputPath: taskDir,
      imageCount: savedCount,
      titles: [],
      duration: Date.now() - (task.startedAt ?? Date.now())
    }

    for (const cb of this.completeCallbacks) cb(result)
  }

  // ── 辅助方法 ──

  // 加载产品图片为纯 base64（无 data: 前缀）
  // nano-banana 的 urls 字段期望 HTTP URL 或纯 base64 字符串
  // data URI 格式（data:image/png;base64,...）会被当作无效 URL 静默忽略
  private async loadImagesAsBase64(paths: string[]): Promise<string[]> {
    const results: string[] = []
    for (const p of paths) {
      try {
        const buffer = await readFile(p)
        results.push(buffer.toString('base64'))
      } catch (error) {
        this.logger.warn('读取图片失败', { path: p })
      }
    }
    return results
  }

  // DashScope OpenAI 兼容视觉接口要求 image_url.url 为 data URL
  private async loadImagesAsDataUrls(paths: string[]): Promise<string[]> {
    const results: string[] = []
    for (const p of paths) {
      try {
        const buffer = await readFile(p)
        const ext = extname(p).slice(1).toLowerCase()
        const mimeMap: Record<string, string> = {
          jpg: 'image/jpeg',
          jpeg: 'image/jpeg',
          png: 'image/png',
          webp: 'image/webp',
          gif: 'image/gif',
          bmp: 'image/bmp'
        }
        const mime = mimeMap[ext] ?? 'image/png'
        results.push(`data:${mime};base64,${buffer.toString('base64')}`)
      } catch {
        this.logger.warn('读取图片失败', { path: p })
      }
    }
    return results
  }

  // 加载语言模板文件（支持 en/ru/es + title）
  private async loadLanguageTemplate(language: string): Promise<string> {
    const fileName = getSystemTemplateFileName(language) ?? 'en.txt'

    for (const p of getSystemTemplateReadPaths(fileName)) {
      try {
        return await readFile(p, 'utf-8')
      } catch { /* 尝试下一个路径 */ }
    }

    this.logger.error('语言模板文件未找到', undefined, { language })
    return ''
  }

  private async loadRequiredLanguageTemplate(language: string, label: string): Promise<string> {
    const template = await this.loadLanguageTemplate(language)
    if (template.trim().length > 0) return template

    const fileName = getSystemTemplateFileName(language) ?? 'en.txt'
    throw new Error(`${label} ${fileName} 未找到或为空，请检查 templates 目录`)
  }

  // 生成标题（并行任务）
  private async generateTitles(config: TaskInfo['config'], titleTemplate: string): Promise<string[]> {
    const tc = config.titleConfig
    const prompt = titleTemplate
      .replace(/\{\{PRODUCT_NAME\}\}/g, config.productName)
      .replace(/\{\{PLATFORM\}\}/g, tc.platform)
      .replace(/\{\{REGION\}\}/g, tc.region)
      .replace(/\{\{TITLE_COUNT\}\}/g, String(tc.titleCount))
      .replace(/\{\{TITLE_CHAR_LIMIT\}\}/g, String(tc.titleCharLimit))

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

  // 从类目中随机抽取风格，scope='all' 时从所有类目里随机
  private pickRandomStyle(category: string, scope: 'category' | 'all' = 'category'): string {
    if (scope === 'all') {
      const allStyles = DESIGN_CATEGORIES.flatMap(c => c.styles)
      const style = allStyles[Math.floor(Math.random() * allStyles.length)]
      this.logger.info('随机抽取风格（全类目）', { style })
      return style
    }
    const cat = DESIGN_CATEGORIES.find(c => c.name === category)
    if (!cat || cat.styles.length === 0) {
      this.logger.warn('未找到类目风格列表，使用类目名', { category })
      return category
    }
    const style = cat.styles[Math.floor(Math.random() * cat.styles.length)]
    this.logger.info('随机抽取风格', { category, style })
    return style
  }

  // 取第1组的 colorTone 作为基准，强制统一所有组，防止大模型输出色调不一致
  private normalizeColorTone(groups: PromptGroup[]): PromptGroup[] {
    if (groups.length === 0) return groups
    const baseColor = groups[0].colorTone
    return groups.map(g => ({ ...g, colorTone: baseColor }))
  }

  // 计算总进度百分比
  private calcPercent(
    outerCur: number, outerTotal: number,
    innerCur: number, innerTotal: number,
    groupCur: number, groupTotal: number
  ): number {
    const totalSteps = outerTotal * innerTotal * groupTotal
    if (totalSteps === 0) return 0  // 防止除零，选中组为 0 时返回 0%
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

  private isTaskCancelled(taskId: string): boolean {
    return this.cancelledTaskIds.has(taskId)
  }

  private shouldStopTask(taskId: string): boolean {
    return this.cancelled || this.isTaskCancelled(taskId)
  }

  private finishTask(taskId: string): void {
    if (this.currentTaskId === taskId) {
      this.currentTaskId = null
    }
    this.cancelledTaskIds.delete(taskId)
  }

  private clearCheckpointForTask(taskId: string): void {
    const checkpoint = this.configStore.getCheckpoint()
    if (checkpoint?.taskId === taskId) {
      this.configStore.setCheckpoint(null)
    }
  }
}
