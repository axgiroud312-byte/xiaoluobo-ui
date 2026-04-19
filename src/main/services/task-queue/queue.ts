import { ConfigStore } from '../config-store/store'
import { Logger } from '../logger/logger'
import type { TaskConfig, TaskInfo, TaskStatus } from '@shared/types/task.types'

export class TaskQueue {
  private tasks: TaskInfo[] = []
  private configStore: ConfigStore
  private logger: Logger

  constructor(configStore: ConfigStore) {
    this.configStore = configStore
    this.logger = new Logger('TaskQueue')
    // 从持久化存储恢复队列
    this.tasks = configStore.getTaskQueue()
    // 将运行中的任务恢复为暂停状态
    for (const task of this.tasks) {
      if (task.status === 'running') {
        task.status = 'paused'
      }
    }
    this.persist()
    this.logger.info(`队列已恢复，共 ${this.tasks.length} 个任务`)
  }

  // 添加任务
  enqueue(config: TaskConfig): string {
    const id = crypto.randomUUID()
    const task: TaskInfo = {
      id,
      config,
      status: 'pending',
      createdAt: Date.now()
    }
    this.tasks.push(task)
    this.persist()
    this.logger.info('任务入队', { id, productNumber: config.productNumber })
    return id
  }

  // 取出下一个待执行的任务（标记为 running）
  dequeue(): TaskInfo | null {
    const task = this.tasks.find(t => t.status === 'pending')
    if (task) {
      task.status = 'running'
      task.startedAt = Date.now()
      this.persist()
    }
    return task ?? null
  }

  // 标记任务完成
  complete(taskId: string, outputPath: string): void {
    const task = this.findTask(taskId)
    if (task) {
      task.status = 'completed'
      task.completedAt = Date.now()
      task.outputPath = outputPath
      this.persist()
      this.logger.info('任务完成', { id: taskId })
    }
  }

  // 标记任务失败
  fail(taskId: string, error: string): void {
    const task = this.findTask(taskId)
    if (task) {
      task.status = 'failed'
      task.completedAt = Date.now()
      task.error = error
      this.persist()
      this.logger.error('任务失败', undefined, { id: taskId, error })
    }
  }

  // 暂停任务
  pause(taskId: string): void {
    const task = this.findTask(taskId)
    if (task && task.status === 'running') {
      task.status = 'paused'
      this.persist()
    }
  }

  // 恢复任务
  resume(taskId: string): void {
    const task = this.findTask(taskId)
    if (task && task.status === 'paused') {
      task.status = 'pending'
      this.persist()
    }
  }

  // 取消任务
  cancel(taskId: string): void {
    const task = this.findTask(taskId)
    if (task && (task.status === 'pending' || task.status === 'running' || task.status === 'paused')) {
      task.status = 'cancelled'
      this.persist()
      this.logger.info('任务已取消', { id: taskId })
    }
  }

  // 删除任务
  remove(taskId: string): void {
    this.tasks = this.tasks.filter(t => t.id !== taskId)
    this.persist()
  }

  // 获取全部任务
  getAll(): TaskInfo[] {
    return [...this.tasks]
  }

  // 获取待执行任务数
  get pendingCount(): number {
    return this.tasks.filter(t => t.status === 'pending').length
  }

  get length(): number {
    return this.tasks.length
  }

  // 查找任务（内部）
  private findTask(taskId: string): TaskInfo | undefined {
    return this.tasks.find(t => t.id === taskId)
  }

  // 按 ID 获取任务（外部调用，中断恢复用）
  getTask(taskId: string): TaskInfo | undefined {
    return this.findTask(taskId)
  }

  // 持久化到磁盘
  private persist(): void {
    this.configStore.setTaskQueue(this.tasks)
  }

  // 立即持久化（退出时调用）
  persistNow(): void {
    const checkpoint = this.configStore.getCheckpoint()
    for (const task of this.tasks) {
      if (task.status === 'running') {
        // 有检查点的任务标为 paused（可从断点恢复）；
        // 无检查点说明还未生成任何图片，重置为 pending（下次从头开始，避免 Bug F）
        task.status = checkpoint?.taskId === task.id ? 'paused' : 'pending'
      }
    }
    this.persist()
    this.logger.info('队列已保存')
  }
}
