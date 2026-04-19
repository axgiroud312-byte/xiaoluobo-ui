# 系统架构

## 1. 进程模型

```
┌─────────────────────────────────────┐
│           Electron App              │
│                                     │
│  ┌──────────┐    ┌───────────────┐  │
│  │  Main    │    │   Renderer    │  │
│  │ (Node.js)│◄──►│ (Chromium)   │  │
│  │          │    │  Vue 3 + Pinia│  │
│  └────┬─────┘    └───────┬───────┘  │
│       │                  │          │
│       └──────┬───────────┘          │
│          Preload                    │
│       (context bridge)              │
└─────────────────────────────────────┘
```

| 进程 | 运行时 | 职责 |
|------|--------|------|
| Main | Node.js | API 调用、文件 IO、任务队列、IPC Handler |
| Renderer | Chromium | Vue 3 UI，只通过 window.api 与 Main 通信 |
| Preload | 两者之间 | 上下文隔离桥，将 ipcRenderer 封装为 window.api |

**CLI 入口**：`src/cli/` 直接复用 `src/main/services/`，通过 `cli/adapters/` 替换 Electron 专属依赖（electron-store → JSON 文件），在纯 Node 下运行，不启动 Chromium。

---

## 2. IPC 通信模式

### 双向请求（渲染 → 主进程）

```typescript
// Renderer
const result = await window.api.task.create(config)

// Preload
ipcRenderer.invoke(IPC.TASK_CREATE, config)

// Main
ipcMain.handle(IPC.TASK_CREATE, (_, config) => taskQueue.enqueue(config))
```

### 单向事件推送（主进程 → 渲染）

```typescript
// Main（任务进度）
mainWindow.webContents.send(IPC.TASK_PROGRESS, progress)

// Preload（订阅）
ipcRenderer.on(IPC.TASK_PROGRESS, (_, progress) => callback(progress))

// Renderer（组件内）
const unsub = window.api.task.onProgress(p => { ... })
onUnmounted(unsub)  // 组件销毁时取消订阅
```

**频道命名规范**：`domain:action`（如 `task:progress`、`api:check-balance`）。所有频道名定义在 `src/shared/constants/ipc-channels.ts`，禁止硬编码字符串。

---

## 3. 任务状态机

```
                  enqueue()
                     │
               ┌─────▼──────┐
               │   pending   │
               └─────┬──────┘
                     │ dequeue()
               ┌─────▼──────┐
          ┌───►│   running  │◄───┐ resume()
          │    └──┬──┬──┬───┘    │
          │       │  │  │        │
          │  fail()  │  pause()  │
          │       │  │  │        │
          │  ┌────▼┐ │ ┌▼──────┐ │
          │  │failed│ │ │paused │─┘
          │  └─────┘ │ └───────┘
          │          │ complete()
          │    ┌─────▼──────┐
          │    │ completed   │
          │    └────────────┘
          │
cancel() 可从 pending / running / paused 触发 → cancelled
```

**应用启动恢复**：
- `running` 任务 + 有检查点 → 标为 `paused`（可从断点恢复）
- `running` 任务 + 无检查点 → 标为 `pending`（下次从头）

---

## 4. 核心业务流程

```
用户配置产品参数（货号、名称、参数、图片、语言、风格、组数）
    │
    ▼
PROMPT_GENERATE（IPC）
    │
    ├─ 无图 → DashScope chatCompletion（文字模型）
    └─ 有图 → DashScope visionCompletion（视觉模型）
    │
    ▼
返回 raw text → parsePromptGroups() → 10 组 PromptGroup
    │
    ▼
normalizeColorTone()：取第1组 colorTone 覆盖所有10组
    │
    ▼
用户选择 1-10 组，提交 TaskConfig → TASK_CREATE
    │
    ▼
双层循环（TaskExecutor）
    外层：任务队列顺序
    内层：runCount 次重复
    │
    每次迭代：
    ├─ 拼接 prompt（visualPresentation 置顶）
    ├─ Promise.race(submitImage + pollResult, 120s 超时)
    │       超时 → 写 failed.json，跳过，不中断
    ├─ 下载图片 → 保存到层级目录
    ├─ 发送 task:image-saved 事件（前端实时更新画廊）
    └─ 并行：DashScope 生成标题
    │
    ▼
全部完成 → task:complete → task:all-complete
```

---

## 5. 错误处理策略

| 场景 | 处理方式 |
|------|----------|
| API 请求失败 | RetryManager 指数退避重试（1s → 2s → 3s） |
| 同一模型连续失败 2 次 | 自动切换到模型链中下一个，触发 task:model-switched |
| 所有模型耗尽 | 抛 ApiError(retryable: false)，任务标为 failed |
| 单图 120s 超时 | 写 failed.json 跳过，继续下一张 |
| DashScope 网关超时 | HTTP timeout 设为 180s，qwen3.x 必须关闭思考模式 |

---

## 6. 核心设计模式

### 接口驱动存储（可测试、可替换）

```typescript
interface IStoreDriver {
  get(key: string): unknown
  set(key: string, value: unknown): void
}
// GUI: electron-store 驱动
// CLI: JSON 文件驱动（JsonStoreDriver）
```

### 事件驱动进度更新

Main 进程通过 `webContents.send()` 推送进度事件，Renderer 订阅后实时更新 UI，无需轮询。订阅函数返回取消订阅函数，组件销毁时调用。

### 模型链式降级

`RetryManager` 维护每种模型类型（image/text/vision）的失败计数。失败 < 2 次重试同一模型，≥ 2 次切换下一个。成功后重置计数。
