# 技术栈与项目规范

## 技术栈版本

| 层 | 技术 | 版本 |
|----|------|------|
| 桌面框架 | Electron | 35.x |
| 构建工具 | electron-vite | 5.0 |
| 前端框架 | Vue 3（Composition API） | 3.5.x |
| 构建 | Vite | 6.x |
| 类型系统 | TypeScript | 5.x |
| 样式 | Tailwind CSS | 3.x |
| 状态管理 | Pinia | 2.x |
| 图标 | Material Symbols（Web Font） | — |
| GUI 存储 | electron-store | 10.x（ESM-only） |
| CLI 打包 | tsup | 8.x（输出 CJS） |
| CLI 框架 | Commander.js | 14.x |
| 测试 | Vitest | 3.x（environment: node） |

---

## 目录结构

```
xiaoluobo-ui/
├── src/
│   ├── main/               # Electron 主进程
│   │   ├── index.ts        # 入口，注册协议、创建窗口
│   │   ├── ipc/            # IPC Handler 注册中心
│   │   └── services/       # 业务服务层（CLI 共用）
│   │       ├── api-client/ # GrasiService、DashScopeService
│   │       ├── task-queue/ # TaskExecutor、TaskQueue
│   │       ├── config-store/ # ConfigStore + IStoreDriver
│   │       ├── retry/      # RetryManager
│   │       └── checkpoint/ # 检查点相关
│   ├── preload/
│   │   └── index.ts        # contextBridge 暴露 window.api
│   ├── renderer/
│   │   ├── App.vue
│   │   ├── main.ts
│   │   └── modules/        # 功能模块（每个模块一个目录）
│   ├── cli/
│   │   ├── index.ts        # Commander 主入口，bin: xlb
│   │   ├── commands/       # 每个命令一个文件（11个）
│   │   └── adapters/       # 替换 Electron 专属依赖
│   └── shared/
│       ├── constants/      # IPC 频道、模型列表、设计风格
│       └── types/          # 共享 TypeScript 类型
├── templates/              # 语言提示词模板（en/ru/es/title）
├── resources/              # 图标等构建资源
│   └── icon.icns
├── docs/                   # 开发文档
├── test/
│   └── cli/               # CLI 单元测试
├── electron.vite.config.ts
├── tailwind.config.js
├── tsconfig.node.json      # main + preload + shared
├── tsconfig.web.json       # renderer + shared
├── tsconfig.cli.json       # cli + shared + main/services
└── tsup.config.ts          # CLI 打包配置
```

---

## TypeScript 三配置策略

| tsconfig | 覆盖范围 | 编译目标 | 特殊说明 |
|----------|---------|----------|---------|
| `tsconfig.node.json` | main/ + preload/ + shared/ | ESNext / Node | 可使用 Electron API |
| `tsconfig.web.json` | renderer/ + shared/ | ESNext / Browser | 可使用 DOM API |
| `tsconfig.cli.json` | cli/ + shared/ + main/services/ | ES2022 / Node | 排除 Electron 专属文件（index.ts、ipc/） |

**CLI 共用服务层**：`tsconfig.cli.json` 包含 `main/services/`，但排除 `main/index.ts` 和 `main/ipc/`（这两个文件依赖 Electron API）。

---

## 编码规范

### Vue 组件
- 全部使用 `<script setup lang="ts">`，不用 Options API
- 共享组件以 `App` 为前缀（如 `AppButton`、`AppCard`、`AppModal`）
- 模块私有组件放在模块的 `components/` 目录下

### IPC 通信
- 频道名**禁止硬编码字符串**，必须使用 `IPC.CHANNEL_NAME` 常量
- 新增频道先在 `ipc-channels.ts` 定义，再在 `ipc/index.ts` 注册 handler，最后在 `preload/index.ts` 暴露

### API 调用
- 所有 API 调用在主进程，渲染进程通过 `window.api` IPC 桥调用
- 图片转 base64：使用 `window.api.file.readImageAsBase64(path)`
- 本地图片展示：使用 `safe-file://` 协议（`file://` 会被 CSP 拦截）

### 存储
- `electron-store` v10+ 是 ESM-only，**必须在 electron-vite 中 bundle 而非 externalize**
- CLI 使用 `JsonStoreDriver`，配置文件默认路径 `~/.config/xlb/config.json`

---

## UI 色彩系统

深色主题，定义在 `tailwind.config.js`：

| 用途 | Tailwind Token | Hex |
|------|---------------|-----|
| 品牌金黄 | `brand` | #C9A84C |
| 品牌金黄 Hover | `brand-hover` | #D4B96A |
| 背景最深层 | `bg-base` | #0A0C12 |
| 侧边栏背景 | `sidebar-bg` | — |
| 卡片背景 | `card-bg` | — |
| 正文 | `text-primary` | #E8ECF4 |
| 标题 | `text-heading` | #F0EDEB |
| 辅助灰 | `text-muted` | #7A85A0 |

---

## 构建命令速查

```bash
cd ~/Desktop/xiaoluobo-ui

npm run dev           # 开发模式（Electron hot reload）
npm run build         # 编译 main + renderer + preload
npm run package:mac   # 打包 macOS DMG
npm run package:win   # 打包 Windows x64 NSIS（支持从 macOS 交叉编译）

npm run cli:build     # tsup 打包 CLI → dist/cli/index.cjs
npm run lint          # ESLint + 自动修复
npm run typecheck     # vue-tsc 类型检查
npm run test          # Vitest 单次运行
npm run cli:test      # CLI 专用测试
```

---

## CLI 退出码

| 码 | 含义 |
|----|------|
| 0 | 成功 |
| 1 | 通用错误 |
| 2 | 参数错误 |
| 3 | API 错误 |
| 4 | 用户取消 |
| 5 | 余额不足 |
| 6 | 检查点冲突 |
