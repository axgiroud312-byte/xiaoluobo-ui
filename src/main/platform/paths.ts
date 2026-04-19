// 平台路径抽象：让 services 不直接依赖 electron 的 app.getPath
// Electron 端通过 setPlatformPaths 注入 app.getPath 的实现；CLI 用 Node 默认实现

import { tmpdir } from 'os'

export interface IPlatformPaths {
  // 临时目录
  getTempDir(): string
  // 应用根目录（查找 templates/ 等静态资源时使用）
  getAppRoot(): string
  // 用户数据目录（保存可写的模板覆盖等用户态资源）
  getUserDataDir(): string
  // 生产环境打包后资源目录；开发或 CLI 下为 null
  getResourcesDir(): string | null
}

const defaultPaths: IPlatformPaths = {
  getTempDir: () => tmpdir(),
  getAppRoot: () => process.cwd(),
  getUserDataDir: () => process.cwd(),
  getResourcesDir: () => process.resourcesPath ?? null
}

let platformPaths: IPlatformPaths = defaultPaths

export function setPlatformPaths(paths: IPlatformPaths): void {
  platformPaths = paths
}

export function getPlatformPaths(): IPlatformPaths {
  return platformPaths
}
