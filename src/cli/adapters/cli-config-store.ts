// CLI 版 ConfigStore driver：基于 JSON 文件（不加密）
// 位置：与 Electron userData 同级的 cli-config.json，方便排查
// 不与 GUI 共享：electron-store 有加密层，CLI 另存一份更清晰

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { homedir } from 'os'
import { dirname, join } from 'path'
import { ConfigStore, type IStoreDriver } from '@main/services/config-store/store'

// 模拟 Electron 的 userData 目录位置
function getUserDataDir(): string {
  const appName = 'xiaoluobo-ui'
  const plat = process.platform
  if (plat === 'darwin') {
    return join(homedir(), 'Library', 'Application Support', appName)
  }
  if (plat === 'win32') {
    return join(process.env['APPDATA'] ?? join(homedir(), 'AppData', 'Roaming'), appName)
  }
  // linux / 其他
  return join(process.env['XDG_CONFIG_HOME'] ?? join(homedir(), '.config'), appName)
}

export function getCliConfigPath(override?: string): string {
  if (override) return override
  return join(getUserDataDir(), 'cli-config.json')
}

// 按点号路径读写嵌套对象
function getByPath(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.')
  let cur: unknown = obj
  for (const p of parts) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[p]
  }
  return cur
}

function setByPath(obj: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('.')
  let cur: Record<string, unknown> = obj
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i]
    if (typeof cur[p] !== 'object' || cur[p] === null) {
      cur[p] = {}
    }
    cur = cur[p] as Record<string, unknown>
  }
  cur[parts[parts.length - 1]] = value
}

export class JsonFileDriver implements IStoreDriver {
  private cache: Record<string, unknown>
  private filePath: string

  constructor(filePath: string) {
    this.filePath = filePath
    this.cache = this.load()
  }

  private load(): Record<string, unknown> {
    if (!existsSync(this.filePath)) return {}
    try {
      const raw = readFileSync(this.filePath, 'utf-8')
      return JSON.parse(raw) as Record<string, unknown>
    } catch {
      return {}
    }
  }

  private save(): void {
    mkdirSync(dirname(this.filePath), { recursive: true })
    writeFileSync(this.filePath, JSON.stringify(this.cache, null, 2), 'utf-8')
  }

  get(key: string): unknown {
    return getByPath(this.cache, key)
  }

  set(key: string, value: unknown): void {
    setByPath(this.cache, key, value)
    this.save()
  }
}

export function createCliConfigStore(filePath?: string): ConfigStore {
  const actualPath = getCliConfigPath(filePath)
  return new ConfigStore(new JsonFileDriver(actualPath))
}
