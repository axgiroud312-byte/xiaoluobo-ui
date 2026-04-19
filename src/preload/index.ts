import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/constants/ipc-channels'
import type {
  TaskConfig, TaskInfo, TaskProgress, TaskResult, TaskError,
  ModelSwitchInfo, CostEstimate, Checkpoint, TrialGenerateParams,
  PromptGroup, PromptGenerateParams, TaskTemplate, CustomPromptTemplate
} from '@shared/types/task.types'
import type { AppSettings } from '@shared/types/settings.types'

// 事件订阅辅助函数：返回取消订阅的函数
function onEvent<T>(channel: string, callback: (data: T) => void): () => void {
  const handler = (_event: Electron.IpcRendererEvent, data: T) => callback(data)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

// 暴露类型安全的 API 到渲染进程
const api = {
  task: {
    create: (config: TaskConfig): Promise<string[]> =>
      ipcRenderer.invoke(IPC.TASK_CREATE, config),
    runAll: (): Promise<void> =>
      ipcRenderer.invoke(IPC.TASK_RUN_ALL),
    pause: (): Promise<void> =>
      ipcRenderer.invoke(IPC.TASK_PAUSE),
    resume: (): Promise<void> =>
      ipcRenderer.invoke(IPC.TASK_RESUME),
    cancel: (taskId: string): Promise<void> =>
      ipcRenderer.invoke(IPC.TASK_CANCEL, taskId),
    remove: (taskId: string): Promise<void> =>
      ipcRenderer.invoke(IPC.TASK_REMOVE, taskId),
    getList: (): Promise<TaskInfo[]> =>
      ipcRenderer.invoke(IPC.TASK_GET_LIST),
    trialGenerate: (params: TrialGenerateParams): Promise<string> =>
      ipcRenderer.invoke(IPC.TASK_TRIAL_GENERATE, params),
    estimateCost: (): Promise<CostEstimate> =>
      ipcRenderer.invoke(IPC.TASK_ESTIMATE_COST),
    hasCheckpoint: (): Promise<Checkpoint | null> =>
      ipcRenderer.invoke(IPC.TASK_HAS_CHECKPOINT),
    clearCheckpoint: (): Promise<void> =>
      ipcRenderer.invoke(IPC.TASK_CLEAR_CHECKPOINT),
    onProgress: (callback: (progress: TaskProgress) => void) =>
      onEvent<TaskProgress>(IPC.TASK_PROGRESS, callback),
    onComplete: (callback: (result: TaskResult) => void) =>
      onEvent<TaskResult>(IPC.TASK_COMPLETE, callback),
    onError: (callback: (error: TaskError) => void) =>
      onEvent<TaskError>(IPC.TASK_ERROR, callback),
    onModelSwitched: (callback: (info: ModelSwitchInfo) => void) =>
      onEvent<ModelSwitchInfo>(IPC.TASK_MODEL_SWITCHED, callback),
    onImageSaved: (callback: (info: { taskId: string; path: string; name: string }) => void) =>
      onEvent<{ taskId: string; path: string; name: string }>(IPC.TASK_IMAGE_SAVED, callback),
    onAllComplete: (callback: () => void) =>
      onEvent<unknown>(IPC.TASK_ALL_COMPLETE, callback)
  },

  prompt: {
    generate: (params: PromptGenerateParams): Promise<void> =>
      ipcRenderer.invoke(IPC.PROMPT_GENERATE, params),
    onGroupsReady: (callback: (groups: PromptGroup[]) => void) =>
      onEvent<PromptGroup[]>(IPC.PROMPT_GROUPS_READY, callback)
  },

  settings: {
    get: <T>(key: string): Promise<T> =>
      ipcRenderer.invoke(IPC.SETTINGS_GET, key),
    set: (key: string, value: unknown): Promise<void> =>
      ipcRenderer.invoke(IPC.SETTINGS_SET, key, value),
    getAll: (): Promise<AppSettings> =>
      ipcRenderer.invoke(IPC.SETTINGS_GET_ALL)
  },

  file: {
    selectDirectory: (): Promise<string | null> =>
      ipcRenderer.invoke(IPC.FILE_SELECT_DIRECTORY),
    selectImages: (): Promise<string[]> =>
      ipcRenderer.invoke(IPC.FILE_SELECT_IMAGES),
    readImageAsBase64: (path: string): Promise<string> =>
      ipcRenderer.invoke(IPC.FILE_READ_IMAGE_BASE64, path),
    openInExplorer: (path: string): Promise<void> =>
      ipcRenderer.invoke(IPC.FILE_OPEN_IN_EXPLORER, path)
  },

  template: {
    save: (name: string, config: Partial<TaskConfig>): Promise<string> =>
      ipcRenderer.invoke(IPC.TEMPLATE_SAVE, name, config),
    list: (): Promise<TaskTemplate[]> =>
      ipcRenderer.invoke(IPC.TEMPLATE_LIST),
    load: (templateId: string): Promise<Partial<TaskConfig>> =>
      ipcRenderer.invoke(IPC.TEMPLATE_LOAD, templateId),
    delete: (templateId: string): Promise<void> =>
      ipcRenderer.invoke(IPC.TEMPLATE_DELETE, templateId)
  },

  promptTemplate: {
    // 系统内置模板（文件读写，id: 'en'|'ru'|'es'|'title'）
    read: (id: string): Promise<string> =>
      ipcRenderer.invoke(IPC.PROMPT_TEMPLATE_READ, id),
    write: (id: string, content: string): Promise<void> =>
      ipcRenderer.invoke(IPC.PROMPT_TEMPLATE_WRITE, id, content),
    // 用户自定义模板（ConfigStore CRUD）
    listCustom: (): Promise<CustomPromptTemplate[]> =>
      ipcRenderer.invoke(IPC.PROMPT_TEMPLATE_LIST_CUSTOM),
    saveCustom: (id: string | null, name: string, content: string): Promise<CustomPromptTemplate[]> =>
      ipcRenderer.invoke(IPC.PROMPT_TEMPLATE_SAVE_CUSTOM, id, name, content),
    deleteCustom: (id: string): Promise<CustomPromptTemplate[]> =>
      ipcRenderer.invoke(IPC.PROMPT_TEMPLATE_DELETE_CUSTOM, id)
  },

  api: {
    checkBalance: (provider: 'grasi' | 'dashscope'): Promise<number> =>
      ipcRenderer.invoke(IPC.API_CHECK_BALANCE, provider),
    checkAccountBalance: (): Promise<number> =>
      ipcRenderer.invoke(IPC.API_CHECK_ACCOUNT_BALANCE),
    checkModelStatus: (model: string): Promise<boolean> =>
      ipcRenderer.invoke(IPC.API_CHECK_MODEL_STATUS, model),
    pingModels: (): Promise<Array<{ model: string; kind: 'text' | 'vision'; ok: boolean; latencyMs: number; error?: string }>> =>
      ipcRenderer.invoke(IPC.API_PING_MODELS)
  }
}

contextBridge.exposeInMainWorld('api', api)
