import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { TaskInfo, TaskProgress, TaskResult, TaskError, CostEstimate } from '@shared/types/task.types'
import { useUiStore } from './ui.store'

export const useTaskStore = defineStore('task', () => {
  const tasks = ref<TaskInfo[]>([])
  const currentProgress = ref<TaskProgress | null>(null)
  const isRunning = ref(false)

  const taskCount = computed(() => tasks.value.length)
  const pendingCount = computed(() => tasks.value.filter(t => t.status === 'pending').length)
  const completedCount = computed(() => tasks.value.filter(t => t.status === 'completed').length)

  const progressText = computed(() => {
    if (!currentProgress.value) return ''
    const p = currentProgress.value
    return `正在执行：第 ${p.outerLoop.current} / ${p.outerLoop.total} 组任务`
  })

  async function loadTasks() {
    tasks.value = await window.api.task.getList()
  }

  async function createTask(config: Parameters<typeof window.api.task.create>[0]) {
    const ui = useUiStore()
    try {
      const ids = await window.api.task.create(config)
      await loadTasks()
      ui.success(`任务已创建（${ids.length} 个）`)
      return ids
    } catch (err) {
      ui.error((err as Error).message || '任务创建失败')
      return []
    }
  }

  async function removeTask(taskId: string) {
    await window.api.task.remove(taskId)
    await loadTasks()
  }

  async function estimateCost(): Promise<CostEstimate> {
    return await window.api.task.estimateCost()
  }

  async function runAll() {
    isRunning.value = true
    try {
      await window.api.task.runAll()
      // IPC handler 立即返回（后台异步执行），不在此处重置 isRunning
      // isRunning 的重置由 onComplete / onError 事件驱动
    } catch (err) {
      const ui = useUiStore()
      ui.error((err as Error).message || '任务启动失败')
      isRunning.value = false
    }
  }

  async function pause() {
    await window.api.task.pause()
    isRunning.value = false
    useUiStore().info('任务已暂停')
  }

  async function resume() {
    isRunning.value = true
    try {
      await window.api.task.resume()
      // 同 runAll：IPC 立即返回，isRunning 由事件驱动重置
    } catch (err) {
      useUiStore().error((err as Error).message || '恢复执行失败')
      isRunning.value = false
    }
  }

  function updateProgress(progress: TaskProgress) {
    currentProgress.value = progress
  }

  // 订阅 IPC 事件，保存取消函数用于清理
  const unsubs: Array<() => void> = []

  unsubs.push(window.api.task.onProgress(updateProgress))

  unsubs.push(window.api.task.onComplete(async (result: TaskResult) => {
    await loadTasks()
    // 单个任务完成：显示 toast，不重置 isRunning（多任务时仍有后续任务）
    useUiStore().success(`任务完成：生成 ${result.imageCount} 张图片`)
  }))

  unsubs.push(window.api.task.onAllComplete(() => {
    // 全部任务完成：此时才安全地重置运行状态
    currentProgress.value = null
    isRunning.value = false
    loadTasks()
  }))

  unsubs.push(window.api.task.onError(async (error: TaskError) => {
    const ui = useUiStore()
    // 错误 toast 前带阶段信息，更易排查
    const phaseText = {
      'prompt-generation': '提示词生成',
      'image-generation': '图片生成',
      'title-generation': '标题生成',
      'downloading': '图片下载',
      'saving': '保存文件',
      'execution': '任务执行',
      'resume': '断点恢复',
      'user-selection': '用户选择'
    }[error.phase] ?? error.phase
    ui.error(`[${phaseText}] ${error.message || '任务执行出错'}`)
    // 同步最新任务列表，让失败任务的 error 字段更新到 UI
    await loadTasks()
    if (!error.retryable && !error.continues) {
      isRunning.value = false
      currentProgress.value = null
    }
  }))

  unsubs.push(window.api.task.onModelSwitched((info) => {
    useUiStore().warning(`模型已切换：${info.fromModel} → ${info.toModel}（${info.reason}）`)
  }))

  // 每生成一张图片追加到预览档案馆（动态 import 避免循环依赖）
  unsubs.push(window.api.task.onImageSaved(async (info) => {
    const { useBatchImageStore } = await import('@renderer/modules/batch-image/store/batch-image.store')
    const batchStore = useBatchImageStore()
    batchStore.generatedImages.push({ path: info.path, name: info.name })
  }))

  // 应用启动时恢复上次的任务列表（后台异步，不阻塞 store 创建）
  loadTasks().catch(() => {})

  // Store 销毁时清理所有事件监听
  function $dispose() {
    unsubs.forEach(fn => fn())
    unsubs.length = 0
  }

  return {
    tasks, currentProgress, isRunning,
    taskCount, pendingCount, completedCount, progressText,
    loadTasks, createTask, removeTask, estimateCost,
    runAll, pause, resume, updateProgress,
    $dispose
  }
})
