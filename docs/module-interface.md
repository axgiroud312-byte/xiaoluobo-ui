# 模块与接口规格

---

## window.api 完整接口

渲染进程通过 `window.api` 与主进程通信。所有方法返回 Promise，事件订阅返回取消订阅函数。

### task 域

```typescript
window.api.task = {
  // 创建任务并入队，返回 taskId 数组（批量创建时为多个）
  create(config: TaskConfig): Promise<string[]>

  // 启动执行器，开始消费队列中所有 pending 任务
  runAll(): Promise<void>

  pause(): Promise<void>
  resume(): Promise<void>
  cancel(taskId: string): Promise<void>
  remove(taskId: string): Promise<void>
  getList(): Promise<TaskInfo[]>

  // 试生成单张图片（预览用）
  trialGenerate(params: TrialGenerateParams): Promise<string>  // 返回图片本地路径

  // 预估本次生成的积分消耗
  estimateCost(): Promise<CostEstimate>

  // 检查是否有可恢复的检查点
  hasCheckpoint(): Promise<Checkpoint | null>
  clearCheckpoint(): Promise<void>

  // ── 事件订阅（均返回取消订阅函数）──
  onProgress(cb: (p: TaskProgress) => void): () => void
  onComplete(cb: (r: TaskResult) => void): () => void
  onError(cb: (e: TaskError) => void): () => void
  onModelSwitched(cb: (info: ModelSwitchInfo) => void): () => void
  onImageSaved(cb: (info: { taskId: string; path: string; name: string }) => void): () => void
  onAllComplete(cb: () => void): () => void
}
```

### prompt 域

```typescript
window.api.prompt = {
  // 调用 DashScope 生成10组提示词（异步，完成后通过 onGroupsReady 回调）
  generate(params: PromptGenerateParams): Promise<void>

  // 订阅提示词生成完成事件
  onGroupsReady(cb: (groups: PromptGroup[]) => void): () => void
}
```

### settings 域

```typescript
window.api.settings = {
  get<T>(key: string): Promise<T>         // 支持点号路径，如 'apiKeys.grasi'
  set(key: string, value: unknown): Promise<void>
  getAll(): Promise<AppSettings>
}
```

### file 域

```typescript
window.api.file = {
  selectDirectory(): Promise<string | null>
  selectImages(): Promise<string[]>        // 多选，返回路径数组
  readImageAsBase64(path: string): Promise<string>
  openInExplorer(path: string): Promise<void>
}
```

### template 域（任务配置模板）

```typescript
window.api.template = {
  save(name: string, config: Partial<TaskConfig>): Promise<string>   // 返回 templateId
  list(): Promise<TaskTemplate[]>
  load(templateId: string): Promise<Partial<TaskConfig>>
  delete(templateId: string): Promise<void>
}
```

### promptTemplate 域（语言提示词模板）

```typescript
window.api.promptTemplate = {
  // 读取系统内置模板文件（id: 'en' | 'ru' | 'es' | 'title'）
  read(id: string): Promise<string>
  write(id: string, content: string): Promise<void>

  // 用户自定义模板（存储在 ConfigStore）
  listCustom(): Promise<CustomPromptTemplate[]>
  saveCustom(id: string | null, name: string, content: string): Promise<CustomPromptTemplate[]>
  deleteCustom(id: string): Promise<CustomPromptTemplate[]>
}
```

### api 域

```typescript
window.api.api = {
  checkBalance(provider: 'grasi' | 'dashscope'): Promise<number>
  checkAccountBalance(): Promise<number>           // GRASI 账户总积分
  checkModelStatus(model: string): Promise<boolean>
  pingModels(): Promise<Array<{
    model: string
    kind: 'text' | 'vision'
    ok: boolean
    latencyMs: number
    error?: string
  }>>
}
```

---

## IPC 频道分组

所有频道定义在 `src/shared/constants/ipc-channels.ts`。

| 分组 | 频道（invoke/handle） | 说明 |
|------|----------------------|------|
| 任务操作 | TASK_CREATE, RUN_ALL, PAUSE, RESUME, CANCEL, REMOVE, GET_LIST | 任务 CRUD |
| 任务操作 | TRIAL_GENERATE, ESTIMATE_COST, HAS_CHECKPOINT, CLEAR_CHECKPOINT | 辅助操作 |
| 任务事件（send） | TASK_PROGRESS, COMPLETE, ALL_COMPLETE, ERROR, MODEL_SWITCHED, IMAGE_SAVED | 主→渲染推送 |
| 提示词 | PROMPT_GENERATE, GROUPS_READY | 生成提示词 |
| 设置 | SETTINGS_GET, SET, GET_ALL | 配置读写 |
| 文件 | FILE_SELECT_DIRECTORY, SELECT_IMAGES, READ_IMAGE_BASE64, OPEN_IN_EXPLORER | 文件操作 |
| 配置模板 | TEMPLATE_SAVE, LIST, LOAD, DELETE | 任务模板 |
| 提示词模板 | PROMPT_TEMPLATE_READ, WRITE, LIST_CUSTOM, SAVE_CUSTOM, DELETE_CUSTOM | 语言模板 |
| API 代理 | API_CHECK_BALANCE, ACCOUNT_BALANCE, MODEL_STATUS, PING_MODELS | 余额/模型检测 |

---

## 新增 Vue 功能模块步骤

当需要添加新的功能页（如新的自动化工具）时：

**1. 新建模块目录**
```
src/renderer/modules/{module-name}/
├── {ModuleName}View.vue    # 主视图
├── components/             # 子组件（可选）
└── store/                  # Pinia store（可选）
    └── {module-name}.store.ts
```

**2. 注册到模块配置**

`src/shared/constants/modules.config.ts`：
```typescript
{
  id: 'module-name',
  name: '模块显示名',
  icon: 'material_symbol_name',
  component: () => import('@renderer/modules/module-name/ModuleNameView.vue')
}
```

**3. 若需新增 IPC 频道**

`src/shared/constants/ipc-channels.ts`：
```typescript
export const IPC = {
  // ...existing
  MODULE_ACTION: 'module:action',
}
```

**4. 添加 IPC Handler**

`src/main/ipc/index.ts`：
```typescript
ipcMain.handle(IPC.MODULE_ACTION, async (_, params) => {
  return await someService.doAction(params)
})
```

**5. 在 Preload 暴露**

`src/preload/index.ts`，在 `contextBridge.exposeInMainWorld('api', {...})` 中新增域：
```typescript
module: {
  action: (params) => ipcRenderer.invoke(IPC.MODULE_ACTION, params)
}
```

**6. 声明类型**（可选）

`src/shared/types/` 中新增类型文件。

---

## 现有功能模块

| 模块目录 | 功能 |
|---------|------|
| `batch-image` | 批量图片生成（核心模块） |
| `settings` | API Key、模型选择、输出路径配置 |
| `auto-collect` | 自动收集（规划中） |
| `auto-list` | 自动列表（规划中） |
| `material-assets` | 素材资产管理（规划中） |
| `operation-history` | 操作历史记录（规划中） |
