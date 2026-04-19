// CLI 共享上下文：惰性构造服务实例，命令使用时按需拿
// 避免每个命令都重复初始化各个 service

import { ConfigStore } from '@main/services/config-store/store'
import { GrasiService } from '@main/services/api-client/grasi.service'
import { DashScopeService } from '@main/services/api-client/dashscope.service'
import { TaskQueue } from '@main/services/task-queue/queue'
import { TaskExecutor } from '@main/services/task-queue/executor'
import { TemplateStore } from '@main/services/template/template-store'
import { createCliConfigStore } from './adapters/cli-config-store'

export interface CliContext {
  configStore: ConfigStore
  grasi: GrasiService
  dashScope: DashScopeService
  queue: TaskQueue
  executor: TaskExecutor
  templates: TemplateStore
}

let ctx: CliContext | null = null

export interface BuildContextOptions {
  configPath?: string
}

export function buildContext(opts: BuildContextOptions = {}): CliContext {
  if (ctx) return ctx
  const configStore = createCliConfigStore(opts.configPath)
  const grasi = new GrasiService(configStore)
  const dashScope = new DashScopeService(configStore)
  const queue = new TaskQueue(configStore)
  const executor = new TaskExecutor(queue, grasi, dashScope, configStore)
  const templates = new TemplateStore(configStore)
  ctx = { configStore, grasi, dashScope, queue, executor, templates }
  return ctx
}

export function getContext(): CliContext {
  if (!ctx) throw new Error('CLI context 未初始化')
  return ctx
}
