import { defineStore } from 'pinia'
import { ref, computed, onUnmounted } from 'vue'
import type { TaskInfo, TaskProgress, TaskResult, TaskError, ModelSwitchInfo, CostEstimate } from '@shared/types/task.types'

export const useTaskStore = defineStore('task', () => {
  // 任务列表
  const tasks = ref<TaskInfo[]>([])

  // 当前进度
  const currentProgress = ref<TaskProgress | null>(null)

  // 是否正在执行
  const isRunning = ref(false)

  // 计算属性
  const taskCount = computed(() => tasks.value.length)
  const pendingCount = computed(() => tasks.value.filter(t => t.status === 'pending').length)
  const completedCount = computed(() => tasks.value.filter(t => t.status === 'completed').length)

  // 进度描述
  const progressText = computed(() => {
    if (!currentProgress.value) return ''
    const p = currentProgress.value
    return `正在执行：第 ${p.outerLoop.current} / ${p.outerLoop.total} 组任务`
  })

  // 加载任务列表
  async function loadTasks() {
    tasks.value = await window.api.task.getList()
  }

  // 创建任务
  async function createTask(config: Parameters<typeof window.api.task.create>[0]) {
    const ids = await window.api.task.create(config)
    await loadTasks()
    return ids
  }

  // 删除任务
  async function removeTask(taskId: string) {
    await window.api.task.remove(taskId)
    await loadTasks()
  }

  // 预估费用
  async function estimateCost(): Promise<CostEstimate> {
    return await window.api.task.estimateCost()
  }

  // 运行全部
  async function runAll() {
    isRunning.value = true
    try {
      await window.api.task.runAll()
    } finally {
      isRunning.value = false
      await loadTasks()
    }
  }

  // 暂停
  async function pause() {
    await window.api.task.pause()
    isRunning.value = false
  }

  // 恢复
  async function resume() {
    isRunning.value = true
    try {
      await window.api.task.resume()
    } finally {
      isRunning.value = false
    }
  }

  // 更新进度（由 IPC 事件调用）
  function updateProgress(progress: TaskProgress) {
    currentProgress.value = progress
  }

  // 订阅 IPC 事件
  const unsubProgress = window.api.task.onProgress(updateProgress)

  const unsubComplete = window.api.task.onComplete(async (result: TaskResult) => {
    await loadTasks()
    currentProgress.value = null
  })

  const unsubError = window.api.task.onError((error: TaskError) => {
    console.error('任务错误:', error.message)
  })

  return {
    tasks,
    currentProgress,
    isRunning,
    taskCount,
    pendingCount,
    completedCount,
    progressText,
    loadTasks,
    createTask,
    removeTask,
    estimateCost,
    runAll,
    pause,
    resume,
    updateProgress
  }
})
