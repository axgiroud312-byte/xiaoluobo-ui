// Electron 端平台路径注入：import 此文件即用 Electron API 覆盖默认实现
// 仅 Electron 主进程入口引用，CLI 不 import 此文件

import { app } from 'electron'
import { setPlatformPaths } from './paths'

setPlatformPaths({
  getTempDir: () => app.getPath('temp'),
  getAppRoot: () => app.getAppPath(),
  getUserDataDir: () => app.getPath('userData'),
  getResourcesDir: () => process.resourcesPath ?? null
})
