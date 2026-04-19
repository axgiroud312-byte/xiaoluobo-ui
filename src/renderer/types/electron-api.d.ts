import type {
  TaskConfig, TaskInfo, TaskProgress, TaskResult, TaskError,
  ModelSwitchInfo, CostEstimate, Checkpoint, TrialGenerateParams,
  PromptGroup, PromptGenerateParams, TaskTemplate, CustomPromptTemplate
} from '@shared/types/task.types'
import type { AppSettings } from '@shared/types/settings.types'

export interface ElectronAPI {
  task: {
    create(config: TaskConfig): Promise<string[]>
    runAll(): Promise<void>
    pause(): Promise<void>
    resume(): Promise<void>
    cancel(taskId: string): Promise<void>
    remove(taskId: string): Promise<void>
    getList(): Promise<TaskInfo[]>
    trialGenerate(params: TrialGenerateParams): Promise<string>
    estimateCost(): Promise<CostEstimate>
    hasCheckpoint(): Promise<Checkpoint | null>
    clearCheckpoint(): Promise<void>
    onProgress(callback: (progress: TaskProgress) => void): () => void
    onComplete(callback: (result: TaskResult) => void): () => void
    onError(callback: (error: TaskError) => void): () => void
    onModelSwitched(callback: (info: ModelSwitchInfo) => void): () => void
    onImageSaved(callback: (info: { taskId: string; path: string; name: string }) => void): () => void
    onAllComplete(callback: () => void): () => void
  }
  promptTemplate: {
    read(id: string): Promise<string>
    write(id: string, content: string): Promise<void>
    listCustom(): Promise<CustomPromptTemplate[]>
    saveCustom(id: string | null, name: string, content: string): Promise<CustomPromptTemplate[]>
    deleteCustom(id: string): Promise<CustomPromptTemplate[]>
  }
  prompt: {
    generate(params: PromptGenerateParams): Promise<void>
    onGroupsReady(callback: (groups: PromptGroup[]) => void): () => void
  }
  settings: {
    get<T>(key: string): Promise<T>
    set(key: string, value: unknown): Promise<void>
    getAll(): Promise<AppSettings>
  }
  file: {
    selectDirectory(): Promise<string | null>
    selectImages(): Promise<string[]>
    readImageAsBase64(path: string): Promise<string>
    openInExplorer(path: string): Promise<void>
  }
  template: {
    save(name: string, config: Partial<TaskConfig>): Promise<string>
    list(): Promise<TaskTemplate[]>
    load(templateId: string): Promise<Partial<TaskConfig>>
    delete(templateId: string): Promise<void>
  }
  api: {
    checkBalance(provider: 'grasi' | 'dashscope'): Promise<number>
    checkAccountBalance(): Promise<number>
    checkModelStatus(model: string): Promise<boolean>
    pingModels(): Promise<Array<{ model: string; kind: 'text' | 'vision'; ok: boolean; latencyMs: number; error?: string }>>
  }
}

declare global {
  interface Window {
    api: ElectronAPI
  }
}
