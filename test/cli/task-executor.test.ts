import { describe, expect, it, vi } from 'vitest'
import { tmpdir } from 'os'
import { TaskExecutor } from '../../src/main/services/task-queue/executor'
import type { TaskConfig, TaskInfo } from '../../src/shared/types/task.types'

class FakeQueue {
  constructor(private tasks: TaskInfo[]) {}

  get pendingCount(): number {
    return this.tasks.filter(task => task.status === 'pending').length
  }

  dequeue(): TaskInfo | null {
    const task = this.tasks.find(item => item.status === 'pending')
    if (!task) return null
    task.status = 'running'
    task.startedAt = Date.now()
    return task
  }

  complete(taskId: string, outputPath: string): void {
    const task = this.getTask(taskId)
    if (!task) return
    task.status = 'completed'
    task.outputPath = outputPath
  }

  fail(taskId: string, error: string): void {
    const task = this.getTask(taskId)
    if (!task) return
    task.status = 'failed'
    task.error = error
  }

  pause(taskId: string): void {
    const task = this.getTask(taskId)
    if (task?.status === 'running') {
      task.status = 'paused'
    }
  }

  resume(taskId: string): void {
    const task = this.getTask(taskId)
    if (task?.status === 'paused') {
      task.status = 'pending'
    }
  }

  cancel(taskId: string): void {
    const task = this.getTask(taskId)
    if (task && ['pending', 'running', 'paused'].includes(task.status)) {
      task.status = 'cancelled'
    }
  }

  getTask(taskId: string): TaskInfo | undefined {
    return this.tasks.find(task => task.id === taskId)
  }

  getAll(): TaskInfo[] {
    return [...this.tasks]
  }

  persistNow(): void {}
}

class FakeConfigStore {
  checkpoint: unknown = null

  getNestedSetting(path: string): unknown {
    if (path === 'output.basePath') return tmpdir()
    return ''
  }

  getCheckpoint(): any {
    return this.checkpoint
  }

  setCheckpoint(checkpoint: unknown): void {
    this.checkpoint = checkpoint
  }
}

function createTask(id: string, productNumber: string): TaskInfo {
  const config: TaskConfig = {
    productImages: [],
    productNumber,
    productName: `Product ${productNumber}`,
    language: 'en',
    designStyle: { category: '消费电子', style: '苹果极简高端风' },
    productParams: '',
    runCount: 1,
    aspectRatio: '1:1',
    imageSize: '1K',
    randomStyle: false,
    randomStyleScope: 'category',
    imageModel: 'nano-banana-2',
    textModel: 'qwen3.6-plus',
    visionModel: 'qwen3.6-plus',
    titleConfig: { platform: '', region: '', titleCount: 5, titleCharLimit: 200 },
    selectedGroupIds: [1]
  }

  return {
    id,
    config,
    status: 'pending',
    createdAt: Date.now()
  }
}

async function waitFor(predicate: () => boolean, timeoutMs = 500): Promise<void> {
  const start = Date.now()
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error('waitFor timeout')
    }
    await new Promise(resolve => setTimeout(resolve, 5))
  }
}

describe('TaskExecutor cancellation', () => {
  it('取消当前任务时不会中断后续 pending 任务', async () => {
    const tasks = [
      createTask('task-1', 'SKU-1'),
      createTask('task-2', 'SKU-2')
    ]

    const queue = new FakeQueue(tasks)
    const configStore = new FakeConfigStore()
    const dashScope = {
      chatCompletion: vi.fn().mockResolvedValue({
        content: JSON.stringify({
          slideNumber: 1,
          pageAttribute: 'Hero',
          mainTitle: 'Main title',
          subtitleText: 'Subtitle',
          colorTone: 'Blue',
          textAttributes: {
            headlineFont: 'Arial',
            bodyFont: 'Arial',
            headlineSize: '24',
            textColor: '#fff',
            textAlignment: 'center'
          },
          designStyle: 'Modern',
          visualPresentation: 'Hero visual'
        })
      }),
      parsePromptGroups: vi.fn().mockReturnValue([{
        slideNumber: 1,
        pageAttribute: 'Hero',
        mainTitle: 'Main title',
        subtitleText: 'Subtitle',
        colorTone: 'Blue',
        textAttributes: {
          headlineFont: 'Arial',
          bodyFont: 'Arial',
          headlineSize: '24',
          textColor: '#fff',
          textAlignment: 'center'
        },
        designStyle: 'Modern',
        visualPresentation: 'Hero visual'
      }])
    }

    let pollCount = 0
    const grasi = {
      submitImage: vi.fn().mockResolvedValue('draw-task'),
      pollResult: vi.fn().mockImplementation(async () => {
        pollCount += 1
        await new Promise(resolve => setTimeout(resolve, pollCount === 1 ? 40 : 0))
        return {
          id: `draw-${pollCount}`,
          imageUrls: [`https://example.com/${pollCount}.png`],
          status: 'succeeded'
        }
      })
    }

    const executor = new TaskExecutor(queue as any, grasi as any, dashScope as any, configStore as any)
    ;(executor as any).loadLanguageTemplate = vi.fn().mockResolvedValue('template')
    ;(executor as any).outputWriter = {
      initTaskDir: vi.fn().mockImplementation(async (_basePath: string, productNumber: string) => `/tmp/${productNumber}`),
      initIterationDir: vi.fn().mockImplementation(async (taskDir: string) => `${taskDir}/iter`),
      getNextSequence: vi.fn().mockReturnValue(1),
      saveTitles: vi.fn().mockResolvedValue('/tmp/titles.txt')
    }
    ;(executor as any).downloader = {
      downloadAll: vi.fn().mockResolvedValue(['/tmp/output.png'])
    }

    const runPromise = executor.runAll()
    await waitFor(() => tasks[0].status === 'running')

    queue.cancel('task-1')
    executor.cancelTask('task-1')

    await runPromise

    expect(tasks[0].status).toBe('cancelled')
    expect(tasks[1].status).toBe('completed')
    expect((executor as any).downloader.downloadAll).toHaveBeenCalledTimes(1)
  })

  it('标题模板缺失时会在生成图片前快速失败', async () => {
    const task = createTask('task-title', 'SKU-TITLE')
    task.config.titleConfig = {
      platform: 'Amazon',
      region: 'US',
      titleCount: 3,
      titleCharLimit: 120
    }

    const queue = new FakeQueue([task])
    const configStore = new FakeConfigStore()
    const dashScope = {
      chatCompletion: vi.fn(),
      parsePromptGroups: vi.fn()
    }
    const grasi = {
      submitImage: vi.fn(),
      pollResult: vi.fn()
    }

    const executor = new TaskExecutor(queue as any, grasi as any, dashScope as any, configStore as any)
    ;(executor as any).loadLanguageTemplate = vi.fn().mockImplementation(async (language: string) => {
      return language === 'title' ? '' : 'template'
    })
    ;(executor as any).outputWriter = {
      initTaskDir: vi.fn().mockResolvedValue('/tmp/SKU-TITLE'),
      initIterationDir: vi.fn(),
      getNextSequence: vi.fn(),
      saveTitles: vi.fn()
    }
    ;(executor as any).downloader = {
      downloadAll: vi.fn()
    }

    await executor.runAll()

    expect(task.status).toBe('failed')
    expect(grasi.submitImage).not.toHaveBeenCalled()
    expect(dashScope.chatCompletion).not.toHaveBeenCalled()
  })
})
