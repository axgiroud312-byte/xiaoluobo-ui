# 服务层接口速查

所有服务在 `src/main/services/` 下，CLI 和 GUI 共用同一套实现。

---

## TaskExecutor

**文件**：`task-queue/executor.ts`

核心调度引擎，双层循环（外层任务队列 × 内层 runCount 重复）。

```typescript
class TaskExecutor {
  // 启动执行器，开始消费队列
  start(): void
  // 暂停（等当前图片完成后停止）
  pause(): void
  // 恢复
  resume(): void
  // 取消指定任务
  cancel(taskId: string): void
}
```

**关键内部方法**：
- `normalizeColorTone(groups: PromptGroup[]): PromptGroup[]`
  取第1组的 `colorTone` 强制覆盖所有组，确保10张图色调一致。
- 单图生成用 `Promise.race(generateImage(), timeout(120_000))`
  超时后写 `{taskDir}/failed.json`，跳过继续，不抛出。

**prompt 拼接顺序**（发给 nano-banana）：
```
{visualPresentation}
Design Style: {designStyle}
Color Palette: {colorTone}
Page Type: {pageAttribute}
Headline: "{mainTitle}"
Subtitle: "{subtitleText}"
Font: {headlineFont} (headline), {bodyFont} (body)
Text Color: {textColor}, Alignment: {textAlignment}
```

---

## TaskQueue

**文件**：`task-queue/queue.ts`

持久化任务队列，每次操作自动写入 ConfigStore。

```typescript
class TaskQueue {
  enqueue(config: TaskConfig): string          // 返回 taskId（UUID）
  dequeue(): TaskInfo | null                   // 取出下一个 pending 任务，标为 running
  getAll(): TaskInfo[]
  getTask(taskId: string): TaskInfo | undefined

  complete(taskId: string, outputPath: string): void
  fail(taskId: string, error: string): void
  pause(taskId: string): void                  // running → paused
  resume(taskId: string): void                 // paused → pending
  cancel(taskId: string): void
  remove(taskId: string): void

  get pendingCount(): number
  get length(): number

  persistNow(): void                           // 退出时显式调用
}
```

**启动恢复逻辑**：构造函数从 ConfigStore 加载队列，将 `running` 状态的任务：
- 有检查点 → `paused`
- 无检查点 → `pending`

---

## RetryManager

**文件**：`retry/retry-manager.ts`

统一管理 API 调用的重试和模型自动切换。

```typescript
class RetryManager {
  onModelSwitched(callback: (info: ModelSwitchInfo) => void): void

  async executeWithRetry<T>(
    fn: (model: string) => Promise<T>,
    type: 'image' | 'text' | 'vision',
    startModel: string
  ): Promise<{ result: T; usedModel: string }>

  resetFailureCount(type: ModelType): void
  resetAll(): void
}
```

**切换逻辑**：
1. 调用 `fn(model)` 失败，失败计数 +1
2. 失败计数 < 2：指数退避后重试同一模型（1s → 2s → 3s...）
3. 失败计数 ≥ 2：切换到链中下一个模型，重置计数，触发 `onModelSwitched`
4. 所有模型耗尽：抛 `ApiError({ retryable: false })`

---

## GrasiService

**文件**：`api-client/grasi.service.ts`

图片生成 API 客户端，支持 nano-banana 和 GPT Image 两类端点。

```typescript
class GrasiService {
  constructor(configStore: ConfigStore)

  updateApiKey(key: string): void
  updateNode(node: string): void   // 切换节点，实时同步 baseUrl

  // 统一入口，根据 MODEL_ENDPOINT_MAP 自动选择端点
  async submitImage(params: {
    model: string
    prompt: string
    aspectRatio: string
    imageSize: string
    referenceImages: string[]      // base64 或 URL
  }): Promise<string>              // 返回 taskId

  // 轮询结果（60s 后切换长间隔）
  async pollResult(taskId: string, options?: PollOptions): Promise<DrawResult>
  // PollOptions: { intervalMs?, longIntervalMs?, longThresholdMs?, timeoutMs? }

  async getBalance(): Promise<number>          // APIKey 额度
  async getAccountCredits(): Promise<number>   // 账户总积分（需 token）
}
```

**底层端点**：
- nano-banana：`POST /v1/draw/nano-banana`，body: `{ model, prompt, aspectRatio, imageSize, urls, webHook: "-1" }`
- GPT Image：`POST /v1/draw/completions`
- 轮询：`POST /v1/draw/result`，body: `{ taskId }`

---

## DashScopeService

**文件**：`api-client/dashscope.service.ts`

阿里云 Qwen 模型客户端，兼容 OpenAI Chat Completions 格式。

```typescript
class DashScopeService {
  constructor(configStore: ConfigStore)

  updateApiKey(key: string): void

  async chatCompletion(params: {
    model: string
    messages: Message[]
    temperature?: number     // 默认 0.6
    systemMessage?: string
  }): Promise<{ content: string; model: string }>

  async visionCompletion(params: {
    model: string
    imageBase64: string
    prompt: string
    systemMessage?: string
  }): Promise<{ content: string; model: string }>

  // 解析 Qwen 返回的10组 JSON 提示词
  parsePromptGroups(raw: string): PromptGroup[]
}
```

**关键配置**：
- `temperature: 0.6`（两个方法均默认）
- `extra_body: { enable_thinking: false }`（qwen3.x 必传，否则 60s+ 超时）
- HTTP timeout：180s

---

## ConfigStore

**文件**：`config-store/store.ts`

抽象配置存储，通过 `IStoreDriver` 接口支持不同底层实现。

```typescript
interface IStoreDriver {
  get(key: string): unknown
  set(key: string, value: unknown): void
}

class ConfigStore {
  constructor(driver: IStoreDriver)

  // 通用读写（支持点号路径，如 "apiKeys.grasi"）
  get<T>(key: string): T | undefined
  set<T>(key: string, value: T): void
  getAll(): AppSettings

  // 语义化快捷方法
  getTaskQueue(): TaskInfo[]
  setTaskQueue(tasks: TaskInfo[]): void

  getTemplates(): TaskTemplate[]
  setTemplates(templates: TaskTemplate[]): void

  getPromptTemplates(): CustomPromptTemplate[]
  setPromptTemplates(templates: CustomPromptTemplate[]): void

  getCheckpoint(): Checkpoint | null
  setCheckpoint(checkpoint: Checkpoint | null): void
}
```

**驱动实现**：
- GUI（Electron）：`ElectronStoreDriver`（基于 electron-store v10+，ESM-only）
- CLI：`JsonStoreDriver`（读写本地 JSON 文件）

---

## 检查点（Checkpoint）

检查点逻辑内嵌在 `ConfigStore` 和 `TaskExecutor` 中（无独立服务文件）。

```typescript
interface Checkpoint {
  taskId: string
  outerIndex: number   // 外层循环位置（第几个任务）
  innerIndex: number   // 内层循环位置（第几次重复）
  groupIndex: number   // 当前处理到第几组提示词
}
```

**当前行为**：退出时保存当前任务的进度位置。恢复时从头重新运行（待办：从断点继续）。
