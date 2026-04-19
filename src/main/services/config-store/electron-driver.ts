// Electron 端 ConfigStore driver：基于 electron-store（加密、用户数据目录）
// 仅 Electron 主进程引用，CLI 不 import 此文件

import Store from 'electron-store'
import { app } from 'electron'
import { ConfigStore, type IStoreDriver } from './store'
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

export const electronStoreDriver: IStoreDriver = {
  get: (key: string): unknown => store.get(key as keyof StoreSchema),
  set: (key: string, value: unknown): void => store.set(key, value as never)
}

export const configStore = new ConfigStore(electronStoreDriver)
