import Store from 'electron-store'
import { app } from 'electron'
import type { AppSettings } from '@shared/types/settings.types'
import { DEFAULT_SETTINGS } from '@shared/types/settings.types'
import type { TaskInfo, TaskTemplate, Checkpoint } from '@shared/types/task.types'

interface StoreSchema {
  settings: AppSettings
  taskQueue: TaskInfo[]
  templates: TaskTemplate[]
  checkpoint: Checkpoint | null
}

const store = new Store<StoreSchema>({
  name: 'config',
  defaults: {
    settings: {
      ...DEFAULT_SETTINGS,
      output: {
        ...DEFAULT_SETTINGS.output,
        // 默认保存路径为用户桌面
        basePath: app?.getPath('desktop') ?? ''
      }
    },
    taskQueue: [],
    templates: [],
    checkpoint: null
  },
  // API 密钥加密存储
  encryptionKey: 'xiaoluobo-ui-v1-encryption-key'
})

export class ConfigStore {
  // ── 设置 ──

  get<T extends keyof AppSettings>(key: T): AppSettings[T] {
    return store.get(`settings.${key}`) as AppSettings[T]
  }

  set<T extends keyof AppSettings>(key: T, value: AppSettings[T]): void {
    store.set(`settings.${key}`, value)
  }

  getSettings(): AppSettings {
    return store.get('settings')
  }

  getNestedSetting(path: string): unknown {
    return store.get(`settings.${path}`)
  }

  setNestedSetting(path: string, value: unknown): void {
    store.set(`settings.${path}`, value)
  }

  // ── 任务队列持久化 ──

  getTaskQueue(): TaskInfo[] {
    return store.get('taskQueue')
  }

  setTaskQueue(tasks: TaskInfo[]): void {
    store.set('taskQueue', tasks)
  }

  // ── 配置模板 ──

  getTemplates(): TaskTemplate[] {
    return store.get('templates')
  }

  setTemplates(templates: TaskTemplate[]): void {
    store.set('templates', templates)
  }

  // ── 检查点（中断恢复） ──

  getCheckpoint(): Checkpoint | null {
    return store.get('checkpoint')
  }

  setCheckpoint(checkpoint: Checkpoint | null): void {
    store.set('checkpoint', checkpoint)
  }
}

export const configStore = new ConfigStore()
