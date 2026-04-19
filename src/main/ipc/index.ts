import { ipcMain, dialog, shell, BrowserWindow } from 'electron'
import { mkdir, readFile, writeFile } from 'fs/promises'
import { dirname, extname } from 'path'
import { IPC } from '@shared/constants/ipc-channels'
import { configStore } from '../services/config-store/electron-driver'
import { GrasiService } from '../services/api-client/grasi.service'
import { DashScopeService } from '../services/api-client/dashscope.service'
import { TaskQueue } from '../services/task-queue/queue'
import { TaskExecutor } from '../services/task-queue/executor'
import { TemplateStore } from '../services/template/template-store'
import { getSystemTemplateFileName, getSystemTemplateReadPaths, getSystemTemplateWritePath } from '../services/template/system-template-paths'
import { logger } from '../services/logger/logger'
import type { TaskConfig, TrialGenerateParams, PromptGenerateParams } from '@shared/types/task.types'

// 初始化所有服务
const grasiService = new GrasiService(configStore)
const dashScopeService = new DashScopeService(configStore)
const taskQueue = new TaskQueue(configStore)
const taskExecutor = new TaskExecutor(taskQueue, grasiService, dashScopeService, configStore)
const templateStore = new TemplateStore(configStore)

// 辅助：获取主窗口并发送事件
function sendToRenderer(channel: string, data: unknown): void {
  const wins = BrowserWindow.getAllWindows()
  if (wins.length > 0) {
    wins[0].webContents.send(channel, data)
  }
}

// 注册执行器的事件回调 → 转发到渲染进程
taskExecutor.onProgress((progress) => sendToRenderer(IPC.TASK_PROGRESS, progress))
taskExecutor.onComplete((result) => sendToRenderer(IPC.TASK_COMPLETE, result))
taskExecutor.onAllComplete(() => sendToRenderer(IPC.TASK_ALL_COMPLETE, {}))
taskExecutor.onError((error) => sendToRenderer(IPC.TASK_ERROR, error))
taskExecutor.onImageSaved((info) => sendToRenderer(IPC.TASK_IMAGE_SAVED, info))
taskExecutor.getRetryManager().onModelSwitched((info) => sendToRenderer(IPC.TASK_MODEL_SWITCHED, info))

// 统一注册所有 IPC handler，返回清理函数用于优雅退出
export function registerAllIpcHandlers(): { shutdown: () => void } {
  registerFileHandlers()
  registerSettingsHandlers()
  registerTaskHandlers()
  registerPromptHandlers()
  registerPromptTemplateHandlers()
  registerTemplateHandlers()
  registerApiHandlers()
  logger.info('所有 IPC handler 已注册')

  return {
    // 优雅关闭：取消执行中的任务，保存检查点
    shutdown() {
      logger.info('应用即将退出，正在停止任务...')
      taskExecutor.cancel()
      taskQueue.persistNow()
    }
  }
}

// ── 文件操作 ──

function registerFileHandlers(): void {
  ipcMain.handle(IPC.FILE_SELECT_DIRECTORY, async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory', 'createDirectory'],
      title: '选择保存目录'
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle(IPC.FILE_SELECT_IMAGES, async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      title: '选择产品图片',
      filters: [
        { name: '图片文件', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }
      ]
    })
    return result.canceled ? [] : result.filePaths
  })

  ipcMain.handle(IPC.FILE_READ_IMAGE_BASE64, async (_event, filePath: string) => {
    const buffer = await readFile(filePath)
    const ext = extname(filePath).slice(1).toLowerCase()
    const mimeMap: Record<string, string> = {
      png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
      webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp'
    }
    return `data:${mimeMap[ext] || 'image/png'};base64,${buffer.toString('base64')}`
  })

  ipcMain.handle(IPC.FILE_OPEN_IN_EXPLORER, async (_event, dirPath: string) => {
    await shell.openPath(dirPath)
  })
}

// ── 设置 ──

function registerSettingsHandlers(): void {
  ipcMain.handle(IPC.SETTINGS_GET, async (_event, key: string) => {
    return configStore.getNestedSetting(key)
  })

  ipcMain.handle(IPC.SETTINGS_SET, async (_event, key: string, value: unknown) => {
    configStore.setNestedSetting(key, value)
    // 密钥更新后同步到 API 客户端
    if (key === 'apiKeys.grasi') grasiService.updateApiKey(value as string)
    if (key === 'apiKeys.dashscope') dashScopeService.updateApiKey(value as string)
    // 网络节点切换后同步 baseUrl，避免海外密钥发到国内接口
    if (key === 'network.grasiNode') grasiService.updateNode(value as string)
  })

  ipcMain.handle(IPC.SETTINGS_GET_ALL, async () => {
    return configStore.getSettings()
  })
}

// ── 任务 ──

function registerTaskHandlers(): void {
  ipcMain.handle(IPC.TASK_CREATE, async (_event, config: TaskConfig) => {
    const id = taskQueue.enqueue(config)
    return [id]
  })

  ipcMain.handle(IPC.TASK_GET_LIST, async () => {
    return taskQueue.getAll()
  })

  ipcMain.handle(IPC.TASK_RUN_ALL, async () => {
    // 异步执行，不阻塞 IPC 响应
    taskExecutor.runAll().catch(err => {
      logger.error('执行器异常', err as Error)
      sendToRenderer(IPC.TASK_ERROR, {
        taskId: '',
        phase: 'execution',
        message: (err as Error).message || '任务执行异常',
        retryable: false
      })
    })
  })

  ipcMain.handle(IPC.TASK_PAUSE, async () => {
    taskExecutor.pause()
  })

  ipcMain.handle(IPC.TASK_RESUME, async () => {
    taskExecutor.resume().catch(err => {
      logger.error('恢复执行异常', err)
    })
  })

  ipcMain.handle(IPC.TASK_CANCEL, async (_event, taskId: string) => {
    taskQueue.cancel(taskId)
    taskExecutor.cancelTask(taskId)
  })

  ipcMain.handle(IPC.TASK_REMOVE, async (_event, taskId: string) => {
    taskQueue.remove(taskId)
  })

  ipcMain.handle(IPC.TASK_TRIAL_GENERATE, async (_event, params: TrialGenerateParams) => {
    return taskExecutor.trialGenerate(params)
  })

  ipcMain.handle(IPC.TASK_ESTIMATE_COST, async () => {
    return taskExecutor.estimateCost()
  })

  ipcMain.handle(IPC.TASK_HAS_CHECKPOINT, async () => {
    return configStore.getCheckpoint()
  })

  ipcMain.handle(IPC.TASK_CLEAR_CHECKPOINT, async () => {
    configStore.setCheckpoint(null)
  })
}

// ── 提示词生成 ──

function registerPromptHandlers(): void {
  ipcMain.handle(IPC.PROMPT_GENERATE, async (_event, params: PromptGenerateParams) => {
    try {
      logger.info('开始生成提示词', { language: params.language })

      // 加载语言模板
      const fileName = getSystemTemplateFileName(params.language) ?? 'en.txt'

      let template = ''
      for (const p of getSystemTemplateReadPaths(fileName)) {
        try {
          template = await readFile(p, 'utf-8')
          break
        } catch { /* next */ }
      }

      if (!template) {
        throw new Error(`语言模板 ${fileName} 未找到，请检查 templates 目录`)
      }

      const userMessage = `产品名称：${params.productName}\n设计风格：${params.designStyle}\n产品参数：${params.productParams}`

      let response: { content: string }

      if (params.productImages.length > 0) {
        const base64Images: string[] = []
        for (const imgPath of params.productImages) {
          try {
            const buf = await readFile(imgPath)
            const ext = imgPath.split('.').pop()?.toLowerCase() ?? 'png'
            const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`
            base64Images.push(`data:${mime};base64,${buf.toString('base64')}`)
          } catch { /* skip */ }
        }

        response = await dashScopeService.visionCompletion({
          model: params.visionModel,
          systemMessage: template,
          userMessage,
          images: base64Images
        })
      } else {
        response = await dashScopeService.chatCompletion({
          model: params.textModel,
          systemMessage: template,
          userMessage
        })
      }

      const groups = dashScopeService.parsePromptGroups(response.content)
      if (groups.length === 0) {
        throw new Error('模型未返回有效的提示词，请重试')
      }
      sendToRenderer(IPC.PROMPT_GROUPS_READY, groups)
    } catch (err) {
      const message = (err as Error).message || '提示词生成失败'
      logger.error('提示词生成失败', err as Error)
      // 只通过事件通知渲染进程，不再重复 throw
      // （throw 会导致 IPC rejection 在 batch-image.store 的 catch 里再次弹 Toast）
      sendToRenderer(IPC.TASK_ERROR, {
        taskId: '',
        phase: 'prompt-generation',
        message,
        retryable: true
      })
    }
  })
}

// ── 提示词模板文件读写 ──

function registerPromptTemplateHandlers(): void {
  ipcMain.handle(IPC.PROMPT_TEMPLATE_READ, async (_event, id: string) => {
    const fileName = getSystemTemplateFileName(id)
    if (!fileName) throw new Error('不支持的系统模板：' + id)

    for (const p of getSystemTemplateReadPaths(fileName)) {
      try {
        return await readFile(p, 'utf-8')
      } catch { /* next */ }
    }

    throw new Error(`系统模板不存在：${id}`)
  })

  ipcMain.handle(IPC.PROMPT_TEMPLATE_WRITE, async (_event, id: string, content: string) => {
    const fileName = getSystemTemplateFileName(id)
    if (!fileName) throw new Error('不支持的系统模板：' + id)
    const p = getSystemTemplateWritePath(fileName)
    await mkdir(dirname(p), { recursive: true })
    await writeFile(p, content, 'utf-8')
    logger.info('系统提示词模板已保存', { id, path: p })
  })

  // 自定义模板 CRUD
  ipcMain.handle(IPC.PROMPT_TEMPLATE_LIST_CUSTOM, async () => {
    return configStore.getPromptTemplates()
  })

  ipcMain.handle(IPC.PROMPT_TEMPLATE_SAVE_CUSTOM, async (
    _event,
    id: string | null,
    name: string,
    content: string
  ) => {
    const templates = configStore.getPromptTemplates()
    const now = Date.now()
    if (id) {
      // 更新
      const idx = templates.findIndex(t => t.id === id)
      if (idx >= 0) {
        templates[idx] = { ...templates[idx], name, content, updatedAt: now }
      } else {
        templates.push({ id, name, content, createdAt: now, updatedAt: now })
      }
    } else {
      // 新建
      const newId = crypto.randomUUID()
      templates.push({ id: newId, name, content, createdAt: now, updatedAt: now })
    }
    configStore.setPromptTemplates(templates)
    return templates
  })

  ipcMain.handle(IPC.PROMPT_TEMPLATE_DELETE_CUSTOM, async (_event, id: string) => {
    const templates = configStore.getPromptTemplates().filter(t => t.id !== id)
    configStore.setPromptTemplates(templates)
    return templates
  })
}

// ── 模板 ──

function registerTemplateHandlers(): void {
  ipcMain.handle(IPC.TEMPLATE_SAVE, async (_event, name: string, config: Partial<TaskConfig>) => {
    return templateStore.save(name, config)
  })

  ipcMain.handle(IPC.TEMPLATE_LIST, async () => {
    return templateStore.list()
  })

  ipcMain.handle(IPC.TEMPLATE_LOAD, async (_event, templateId: string) => {
    return templateStore.load(templateId) ?? {}
  })

  ipcMain.handle(IPC.TEMPLATE_DELETE, async (_event, templateId: string) => {
    templateStore.delete(templateId)
  })
}

// ── API 代理 ──

function registerApiHandlers(): void {
  ipcMain.handle(IPC.API_CHECK_BALANCE, async (_event, provider: string) => {
    if (provider === 'grasi') {
      return grasiService.getBalance()
    }
    return 0
  })

  ipcMain.handle(IPC.API_CHECK_ACCOUNT_BALANCE, async () => {
    return grasiService.getAccountCredits()
  })

  ipcMain.handle(IPC.API_CHECK_MODEL_STATUS, async (_event, model: string) => {
    // 简化实现：默认可用
    return true
  })

  // 批量探测所有文字/视觉模型连通性
  ipcMain.handle(IPC.API_PING_MODELS, async () => {
    const { TEXT_MODEL_CHAIN, VISION_MODEL_CHAIN } = await import('@shared/constants/models')
    const results = [] as Array<{ model: string; kind: 'text' | 'vision'; ok: boolean; latencyMs: number; error?: string }>
    // 并发控制：一次最多 3 个，避免触发阿里云限流
    const queue: Array<{ model: string; kind: 'text' | 'vision' }> = [
      ...TEXT_MODEL_CHAIN.map(m => ({ model: m, kind: 'text' as const })),
      ...VISION_MODEL_CHAIN.map(m => ({ model: m, kind: 'vision' as const }))
    ]
    async function worker(): Promise<void> {
      while (queue.length > 0) {
        const item = queue.shift()!
        const r = await dashScopeService.pingModel(item.model, item.kind === 'vision')
        results.push({ ...item, ...r })
      }
    }
    await Promise.all([worker(), worker(), worker()])
    return results
  })
}
