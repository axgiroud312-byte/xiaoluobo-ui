import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTaskStore } from '../../src/renderer/stores/task.store'

type ErrorHandler = Parameters<typeof window.api.task.onError>[0]

let onError: ErrorHandler

function createWindowApiMock() {
  onError = async () => {}

  return {
    task: {
      create: vi.fn().mockResolvedValue([]),
      runAll: vi.fn().mockResolvedValue(undefined),
      pause: vi.fn().mockResolvedValue(undefined),
      resume: vi.fn().mockResolvedValue(undefined),
      cancel: vi.fn().mockResolvedValue(undefined),
      remove: vi.fn().mockResolvedValue(undefined),
      getList: vi.fn().mockResolvedValue([]),
      trialGenerate: vi.fn().mockResolvedValue(''),
      estimateCost: vi.fn().mockResolvedValue({ estimatedCredits: 0, currentBalance: 0, sufficient: true, breakdown: [] }),
      hasCheckpoint: vi.fn().mockResolvedValue(null),
      clearCheckpoint: vi.fn().mockResolvedValue(undefined),
      onProgress: vi.fn().mockImplementation(() => () => {}),
      onComplete: vi.fn().mockImplementation(() => () => {}),
      onError: vi.fn().mockImplementation((callback: ErrorHandler) => {
        onError = callback
        return () => {}
      }),
      onModelSwitched: vi.fn().mockImplementation(() => () => {}),
      onImageSaved: vi.fn().mockImplementation(() => () => {}),
      onAllComplete: vi.fn().mockImplementation(() => () => {})
    }
  }
}

describe('task store error handling', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    ;(globalThis as any).window = { api: createWindowApiMock() }
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    vi.clearAllMocks()
    delete (globalThis as any).window
  })

  it('跳过单张图片错误但任务继续时保持运行状态', async () => {
    const store = useTaskStore()
    await Promise.resolve()

    await store.runAll()
    await onError({
      taskId: 'task-1',
      phase: 'image-generation',
      message: '第1张图片生成超时（已跳过）',
      retryable: false,
      continues: true
    })

    expect(store.isRunning).toBe(true)
    expect(store.currentProgress).toBeNull()
  })

  it('终止性错误时会重置运行状态', async () => {
    const store = useTaskStore()
    await Promise.resolve()

    await store.runAll()
    await onError({
      taskId: 'task-1',
      phase: 'execution',
      message: '任务执行失败',
      retryable: false
    })

    expect(store.isRunning).toBe(false)
    expect(store.currentProgress).toBeNull()
  })
})
