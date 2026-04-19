// ConfigStore 抽象：通过可替换的 IStoreDriver 对接底层持久化实现
// 默认不提供 driver；GUI 用 electron-store driver，CLI 用 JSON 文件 driver

import type { AppSettings } from '@shared/types/settings.types'
import { DEFAULT_SETTINGS } from '@shared/types/settings.types'
import type { TaskInfo, TaskTemplate, CustomPromptTemplate, Checkpoint } from '@shared/types/task.types'

// 底层驱动：支持点号路径读写，如 "settings.apiKeys.grasi"
export interface IStoreDriver {
  get(key: string): unknown
  set(key: string, value: unknown): void
}

export class ConfigStore {
  constructor(private driver: IStoreDriver) {}

  // ── 设置 ──

  get<T extends keyof AppSettings>(key: T): AppSettings[T] {
    const val = this.driver.get(`settings.${key}`)
    return (val ?? DEFAULT_SETTINGS[key]) as AppSettings[T]
  }

  set<T extends keyof AppSettings>(key: T, value: AppSettings[T]): void {
    this.driver.set(`settings.${key}`, value)
  }

  getSettings(): AppSettings {
    const val = this.driver.get('settings')
    return (val ?? DEFAULT_SETTINGS) as AppSettings
  }

  getNestedSetting(path: string): unknown {
    return this.driver.get(`settings.${path}`)
  }

  setNestedSetting(path: string, value: unknown): void {
    this.driver.set(`settings.${path}`, value)
  }

  // ── 任务队列持久化 ──

  getTaskQueue(): TaskInfo[] {
    return (this.driver.get('taskQueue') as TaskInfo[]) ?? []
  }

  setTaskQueue(tasks: TaskInfo[]): void {
    this.driver.set('taskQueue', tasks)
  }

  // ── 配置模板 ──

  getTemplates(): TaskTemplate[] {
    return (this.driver.get('templates') as TaskTemplate[]) ?? []
  }

  setTemplates(templates: TaskTemplate[]): void {
    this.driver.set('templates', templates)
  }

  // ── 自定义提示词模板 ──

  getPromptTemplates(): CustomPromptTemplate[] {
    return (this.driver.get('promptTemplates') as CustomPromptTemplate[]) ?? []
  }

  setPromptTemplates(templates: CustomPromptTemplate[]): void {
    this.driver.set('promptTemplates', templates)
  }

  // ── 检查点（中断恢复） ──

  getCheckpoint(): Checkpoint | null {
    return (this.driver.get('checkpoint') as Checkpoint | null) ?? null
  }

  setCheckpoint(checkpoint: Checkpoint | null): void {
    this.driver.set('checkpoint', checkpoint)
  }
}
