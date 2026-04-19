# 小萝卜 CLI 规划文档（`xlb`）

> 目标：把现有 Electron 桌面应用的全部能力暴露成一个**纯命令行工具**，让 Claude Code / Codex / open-claude 等 AI 编码助手可以**无人值守**地调用，完成从配置、生提示词、批量生图到结果归档的全流程。

## 实现状态（2026-04-18）

全部11个命令文件已实现：

| 命令 | 文件 | 状态 |
|------|------|------|
| `xlb config` | commands/config.ts | ✅ 已实现 |
| `xlb styles` | commands/styles.ts | ✅ 已实现 |
| `xlb checkpoint` | commands/checkpoint.ts | ✅ 已实现 |
| `xlb template` | commands/template.ts | ✅ 已实现 |
| `xlb trial` | commands/trial.ts | ✅ 已实现 |
| `xlb generate` | commands/generate.ts | ✅ 已实现 |
| `xlb task` | commands/task.ts | ✅ 已实现 |
| `xlb balance` | commands/balance.ts | ✅ 已实现 |
| `xlb doctor` | commands/doctor.ts | ✅ 已实现 |
| `xlb prompt` | commands/prompt.ts | ✅ 已实现 |
| `xlb models` | commands/models.ts | ✅ 已实现 |

---

## 1. 设计原则

| 原则 | 落实方式 |
|------|----------|
| **机器友好优先** | 默认无颜色、无动画；`--json` 模式输出结构化 JSON；进度用 NDJSON 事件流 |
| **非交互可跑通** | 所有输入来自 flags、文件路径、stdin JSON；绝不 prompt；绝不弹 GUI dialog |
| **与 GUI 代码 100% 复用** | CLI 直接引用 `src/main/services/*`，业务逻辑零重复 |
| **可脚本化** | 规范退出码；命令幂等；长任务返回 taskId 可独立查询 |
| **可观测** | 日志分级；进度事件可订阅；失败原因机读 |
| **零 Electron 运行时** | CLI 在纯 Node 下跑，不启动 Chromium |

---

## 2. 架构

### 2.1 目录

```
src/
├── cli/                       # 新增
│   ├── index.ts               # 入口，解析参数并分发
│   ├── commands/              # 每个命令一个文件
│   │   ├── config.ts
│   │   ├── template.ts
│   │   ├── task.ts
│   │   ├── prompt.ts
│   │   ├── generate.ts
│   │   ├── balance.ts
│   │   ├── checkpoint.ts
│   │   └── doctor.ts
│   ├── adapters/              # 为 services 提供 Electron 依赖替代
│   │   ├── electron-shim.ts   # mock `electron` 的 app.getPath 等
│   │   ├── cli-config-store.ts# 不依赖 electron-store 的 JSON 文件实现
│   │   └── cli-logger.ts      # 替换 electron-log，写 ~/.xlb/logs/*.log
│   ├── io/
│   │   ├── output.ts          # human / json / ndjson 三种格式
│   │   ├── stdin.ts           # 读取 stdin JSON
│   │   └── exit-codes.ts
│   └── util/
│       ├── validate.ts        # 参数校验（复用 TaskConfig 类型）
│       └── resolve-paths.ts
```

### 2.2 代码复用策略

| 现有模块 | CLI 中如何用 |
|----------|------------|
| `services/api-client/*` | 直接引用，零改动 |
| `services/task-queue/queue.ts` | 直接引用，零改动 |
| `services/task-queue/executor.ts` | 需替换 1 处 `app.getPath('temp')` → `os.tmpdir()`（抽一个平台层） |
| `services/template/template-store.ts` | 直接引用 |
| `services/file-manager/*` | 直接引用 |
| `services/retry/retry-manager.ts` | 直接引用 |
| `services/config-store/store.ts` | **替换** — CLI 版用 JSON 文件落盘，实现同样的 `ConfigStore` 接口 |
| `services/logger/logger.ts` | **替换** — CLI 版用 console + 文件轮转，实现同样 Logger 接口 |
| `main/ipc/index.ts` | 不用（CLI 没有 IPC） |

### 2.3 配置与数据位置

CLI 与 GUI 共享同一份配置（用户在任一处改都能互通）：

- macOS: `~/Library/Application Support/xiaoluobo-ui/config.json`
- Windows: `%APPDATA%/xiaoluobo-ui/config.json`
- Linux: `~/.config/xiaoluobo-ui/config.json`

检查点、任务队列、模板沿用同路径。CLI 私有日志写 `~/.xlb/logs/`。

### 2.4 打包与分发

- `package.json` 加 `"bin": { "xlb": "./dist/cli/index.js" }`
- `electron-vite` 不管 CLI；新增 `scripts/build-cli.ts` 用 `tsup` 或 `esbuild` 单文件打包，产物含 shebang 可执行
- 开发阶段：`npm run cli -- <args>` → `tsx src/cli/index.ts <args>`
- 发布：单文件 `dist/cli/index.js`，`npm link` 或 `npm i -g` 均可

---

## 3. 命令结构

采用 `动词资源` 风格，类似 git/kubectl。全局 flags 放前面。

### 3.1 全局 flags

```
--json              机读 JSON 输出
--ndjson            进度事件流（长任务必用）
--quiet / -q        只输出结果，抑制进度
--verbose / -v      输出 debug 日志
--config <path>     覆盖默认 config 文件
--no-color
--timeout <秒>
```

### 3.2 命令总览

```
xlb config          查看/修改配置（API密钥、默认模型、保存路径、节点）
xlb doctor          环境自检：密钥有效性、余额、网络、模型可用性、写入权限
xlb balance         查询 GRASI 余额
xlb template        任务配置模板增删查
xlb prompt          只跑"生提示词"这一步，输出 10 组 JSON
xlb task            任务全生命周期
xlb generate        一把梭：最小输入完成从提示词到出图（串联 prompt + task）
xlb trial           试生成 1 张预览
xlb checkpoint      断点查看/清除
xlb styles          列出 400 种类目×风格组合
xlb models          列出所有可用模型
```

### 3.3 详细子命令

#### config
```
xlb config get [key]                  # key 为点号路径，如 apiKeys.grasi
xlb config set <key> <value>
xlb config unset <key>
xlb config list                       # 全部配置（密钥自动脱敏）
xlb config import <file.json>         # 批量导入
xlb config export > backup.json
```

#### doctor
```
xlb doctor                            # 完整自检
xlb doctor --only network,keys        # 限定检查项
```
输出：每项 ✅/❌，JSON 模式返回 `{checks: [{name, ok, detail}]}`。

#### template
```
xlb template list
xlb template save <name> --from <config.json>
xlb template load <id>                # 输出 JSON 配置
xlb template delete <id>
```

#### prompt
```
xlb prompt generate \
  --product-name "蓝牙耳机" \
  --product-params "续航40h, ANC主动降噪" \
  --design-style "极简科技风" \
  --language en \
  --text-model qwen-plus \
  [--vision-model qwen3.6-plus] \
  [--image <path> ...] \
  --output prompts.json
```
stdin 变体：`cat params.json | xlb prompt generate --stdin --output prompts.json`
输出 10 组 JSON（`PromptGroup[]`）。

#### task
```
xlb task create --config <file.json>                   # 返回 taskId
xlb task create --stdin                                # 从 stdin 读配置
xlb task list [--status running|pending|...]
xlb task show <id>
xlb task run [<id>...] [--all] [--ndjson]              # 阻塞直到完成；NDJSON 事件流
xlb task run --detach                                  # 后台跑，立即返回
xlb task pause
xlb task resume
xlb task cancel <id>
xlb task remove <id>
xlb task watch <id> [--ndjson]                         # 只订阅事件，不触发执行
xlb task estimate [<id>...]                            # 费用预估
```

`task run` 的 NDJSON 事件流（stdout）：
```
{"type":"progress","taskId":"...","phase":"image-generation","outer":{"current":1,"total":3},"percent":42,"message":"..."}
{"type":"model-switched","fromModel":"nano-banana-2","toModel":"nano-banana-2-cl","reason":"连续失败"}
{"type":"image-saved","taskId":"...","path":"/.../00001.png"}
{"type":"complete","taskId":"...","outputPath":"...","imageCount":30,"duration":125000}
{"type":"error","taskId":"...","phase":"image-generation","message":"...","retryable":true}
```

#### generate（一把梭）
```
xlb generate \
  --config task.json \
  --select-groups 1,3,5,7 \          # 或 --select-all / --select-random 4
  --output-dir ~/Desktop/out \
  --ndjson
```
内部：`prompt generate` → 按 `--select-*` 选组 → `task create` → `task run` → 打印最终 `TaskResult`。

#### trial
```
xlb trial \
  --prompt-file group.json \
  --image-model nano-banana-2 \
  --aspect-ratio 1:1 \
  --image-size 2K \
  --reference-images a.png b.png \
  --output trial.png
```

#### checkpoint / styles / models
```
xlb checkpoint show
xlb checkpoint clear
xlb styles list [--category 消费电子]
xlb models list [--type image|text|vision]
```

---

## 4. 输入输出契约

### 4.1 输出模式切换

| 场景 | 默认 | `--json` | `--ndjson` |
|------|------|----------|------------|
| 查询类（list/show/get） | 表格/文本 | 一个 JSON 对象 | 同 `--json` |
| 创建类（create/save） | `创建成功 id=xxx` | `{id, ...}` | 同 `--json` |
| 长任务（run/generate） | 进度条+摘要 | 完成时输出 result | 每行一个事件 |
| 错误 | 红色文本到 stderr | stderr 输出 `{error, code, detail}` JSON | 同 `--json` |

### 4.2 TaskConfig JSON 格式

完全复用 `src/shared/types/task.types.ts` 中的 `TaskConfig`。AI 直接从 `docs/module-interface.md` 读 schema。CLI 启动时用 zod 或手写校验器做结构检查。

示例最小 config：
```json
{
  "productImages": ["/abs/path/a.png"],
  "productNumber": "SKU-001",
  "productName": "蓝牙耳机",
  "language": "en",
  "designStyle": { "category": "消费电子", "style": "极简科技风" },
  "productParams": "续航40h, ANC主动降噪",
  "runCount": 2,
  "aspectRatio": "1:1",
  "imageSize": "2K",
  "randomStyle": false,
  "imageModel": "nano-banana-2",
  "textModel": "qwen-plus",
  "visionModel": "qwen3.6-plus",
  "titleConfig": { "platform": "Amazon", "region": "US", "titleCount": 10, "titleCharLimit": 80 }
}
```

### 4.3 退出码

| 码 | 含义 |
|----|------|
| 0  | 成功 |
| 1  | 未分类错误 |
| 2  | 参数/校验错误（命令不存在、config 非法、文件不存在） |
| 3  | 外部 API 错误（密钥/限流/网络） |
| 4  | 用户取消（SIGINT） |
| 5  | 余额不足 |
| 6  | 检查点冲突（有未完成任务又收到新任务且未加 `--force`） |

### 4.4 信号处理

- `SIGINT`：优雅停止——`taskExecutor.cancel()` + `taskQueue.persistNow()`，打印中断事件，退出码 4
- `SIGTERM`：同上

---

## 5. 对 AI 调用者的契约

每条命令保证：
1. **stdout 只输出业务数据**（JSON/NDJSON/纯文本），日志/进度/提示全部到 stderr（除非 `--ndjson` 明确把事件流接到 stdout）
2. **stdin 支持 JSON**：凡是能从 flag 传的都能从 stdin 传，AI 可以直接 pipe
3. **所有路径支持相对/绝对/`~`**
4. **幂等**：`task create` 同 productNumber + 配置哈希 → 复用已有 taskId；`config set` 可重复执行
5. **可预检**：`--dry-run` 在 `generate` / `task run` 上支持，输出计划不执行

---

## 6. 需要改动的现有代码

| 文件 | 改动 | 原因 |
|------|------|------|
| `src/main/services/task-queue/executor.ts:169` | `app.getPath('temp')` → 抽出 `platformPaths.getTempDir()` | 让 CLI 可替换 |
| `src/main/services/config-store/store.ts` | 抽出接口 `IConfigStore`，现有实现改名 `ElectronConfigStore` | 让 CLI 提供 `CliConfigStore` |
| `src/main/services/logger/logger.ts` | 抽出接口 `ILogger` 或导出工厂函数 | 让 CLI 用 console |
| `src/main/services/api-client/*.service.ts` | 构造函数已接受 `ConfigStore`，无需改动 | — |

所有改动对 GUI 零影响（行为保持不变，只是加了抽象层）。

---

## 7. 实施步骤（建议分 5 次提交）

1. **`feat: 抽出平台适配层`**
   - 新增 `src/main/platform/paths.ts`，把所有 `app.getPath` 调用挪进去
   - `IConfigStore`、`ILogger` 接口拆出
   - GUI 路径不变，回归测试用 `npm run dev` 跑一遍确认无破坏

2. **`feat: 新增 CLI 骨架与全局 flags`**
   - `src/cli/index.ts` + `commander` 解析
   - `xlb --help` / `xlb --version` / `xlb doctor` 可跑
   - `CliConfigStore` 和 `CliLogger` 实现

3. **`feat: CLI 配置、模板、查询类命令`**
   - `config / template / balance / styles / models / checkpoint`
   - 纯只读、无副作用，先把基础设施打磨稳

4. **`feat: CLI 提示词与试生成`**
   - `prompt generate` / `trial`
   - 这一步会打通 DashScope + GRASI 的实际调用

5. **`feat: CLI 任务全生命周期与一把梭`**
   - `task create|run|watch|pause|resume|cancel|list|show|estimate`
   - `generate` 命令组合以上步骤
   - NDJSON 事件流打磨

6. **`feat: CLI 打包与 bin`**
   - `tsup` 单文件产物
   - `package.json` 的 `bin` 字段
   - README 加一段 AI 使用示例

---

## 8. 测试策略

| 层级 | 工具 | 覆盖 |
|------|------|------|
| 单元 | vitest | 参数解析、JSON 格式化、路径解析、退出码 |
| 集成 | vitest + 真实 `CliConfigStore` | `config set/get/list`，模板增删查 |
| 契约 | mock API server | `prompt generate` 解析 10 组、`task run` NDJSON 序列 |
| 端到端 | 脚本 `test/cli-e2e.sh` | 配密钥后跑完整 `xlb generate`，比对 titles.txt 和图片数 |
| 手工 | — | `xlb doctor` / `xlb generate --dry-run` |

---

## 9. AI 调用示例（文档给 AI 看）

```bash
# 0. 环境自检
xlb doctor --json

# 1. 第一次使用先配密钥
xlb config set apiKeys.grasi sk-xxx
xlb config set apiKeys.dashscope sk-yyy
xlb config set savePath ~/Desktop/out

# 2. 生成一个完整任务（一把梭）
cat > /tmp/task.json <<EOF
{ "productImages": ["/tmp/a.png"], "productNumber": "SKU-001", ... }
EOF

xlb generate \
  --config /tmp/task.json \
  --select-all \
  --ndjson \
  | tee run.log \
  | jq -c 'select(.type=="progress") | .percent'

# 3. 结果路径在最后一条 complete 事件里
tail -1 run.log | jq -r '.outputPath'
```

---

## 10. 未来扩展（非本次范围）

- `xlb serve`：起一个本地 HTTP/MCP server，把 CLI 包成 MCP 工具，让 Claude Code 直接以 tool call 方式用
- `xlb replay <run-log.ndjson>`：基于 NDJSON 日志重跑失败节点
- 远程模式：`xlb --remote http://localhost:3000` 连到 serve 端
- GUI 侧加一个"复制为 CLI 命令"按钮，把当前任务配置导出成 `xlb generate ...`

---

**决策点请确认：**
1. 包名 `xlb` 可否？还是换 `xiaoluobo` / `xl` / 其他？
2. 输出模式默认人读、`--json` 机读，这个分轨可否？
3. 配置共享 GUI 的 `electron-store` 路径（同一份 config.json），可否？
4. 按第 7 节分 5~6 次提交推进，可否直接进入第 1 步？

---

## 11. 实施结果与与原计划的偏差

- **CLI 打包格式**：原计划用 ESM 单文件，实际改为 CJS（`.cjs`）。原因：`commander` 等 CJS 依赖在 ESM 产物中触发 "Dynamic require of ... not supported"，改 CJS 一次解决。bin 字段对应改为 `./dist/cli/index.cjs`。
- **配置存储隔离**：GUI 的 electron-store 带对称加密且文件名为 `config.json`；CLI 若直接共享需复现加密解密层（不值得）。实际做法：CLI 用**独立** `cli-config.json`（明文 JSON）存在相同 `userData` 目录，方便排查。如需共享，可通过 `xlb config import/export` 手动同步。
- **json/ndjson 默认静默业务日志**：规划里只说分轨，实施时发现 `ctx.queue` 构造函数会输出 "队列已恢复" 等信息，会污染机读 stdout 的管道。实现上让 `--json`/`--ndjson` 模式下自动把业务 logger 的 info/warn 降级到 quiet（`--verbose` 可覆盖）。
- **测试覆盖**：31 个用例全绿（5 单元 + 6 单元 + 10 e2e 等）。未做的：未模拟 API 调用链路的集成测试（需要 mock server，成本高），留到实际跑真密钥时验证。

## 12. 日常使用

```bash
# 开发时（边改边跑）
npm run cli -- --json models list

# 打包后
npm run cli:build
./dist/cli/index.cjs --json doctor

# 全局安装
npm link
xlb --help
```
