// config 命令组：查看/修改持久化配置
// 密钥脱敏；支持点号嵌套路径；import/export 全量 JSON

import { readFileSync, writeFileSync } from 'fs'
import type { Command } from 'commander'
import { buildContext } from '../context'
import { writeResult, writeErrorAndExit } from '../io/output'
import { ExitCode } from '../io/exit-codes'
import { resolveUserPath } from '../util/resolve-paths'

// 密钥字段在 list 输出时脱敏
const SENSITIVE_PATHS = ['apiKeys.grasi', 'apiKeys.dashscope']

function maskValue(path: string, value: unknown): unknown {
  if (SENSITIVE_PATHS.includes(path) && typeof value === 'string' && value.length > 4) {
    return value.slice(0, 4) + '***' + value.slice(-2)
  }
  return value
}

// 深拷贝并脱敏所有敏感字段
function maskSettings(obj: unknown, prefix = ''): unknown {
  if (obj === null || typeof obj !== 'object') return obj
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (SENSITIVE_PATHS.includes(path)) {
      out[k] = maskValue(path, v)
    } else if (typeof v === 'object' && v !== null) {
      out[k] = maskSettings(v, path)
    } else {
      out[k] = v
    }
  }
  return out
}

export function registerConfigCommand(program: Command): void {
  const cmd = program.command('config').description('配置管理')

  cmd
    .command('get [key]')
    .description('读取配置项；key 为点号路径（如 apiKeys.grasi）；省略则输出全部')
    .action(async (key: string | undefined) => {
      const ctx = buildContext({ configPath: program.opts().config })
      if (!key) {
        writeResult(maskSettings(ctx.configStore.getSettings()))
        return
      }
      const value = ctx.configStore.getNestedSetting(key)
      writeResult(maskValue(key, value))
    })

  cmd
    .command('set <key> <value>')
    .description('设置配置项；支持点号路径；value 为 JSON 时自动解析')
    .action(async (key: string, value: string) => {
      const ctx = buildContext({ configPath: program.opts().config })
      let parsed: unknown = value
      // 尝试按 JSON 解析（数字、布尔、数组、对象）
      try { parsed = JSON.parse(value) } catch { /* 保持字符串 */ }
      ctx.configStore.setNestedSetting(key, parsed)
      writeResult({ ok: true, key, value: maskValue(key, parsed) })
    })

  cmd
    .command('unset <key>')
    .description('删除配置项（置为 undefined）')
    .action(async (key: string) => {
      const ctx = buildContext({ configPath: program.opts().config })
      ctx.configStore.setNestedSetting(key, undefined)
      writeResult({ ok: true, key })
    })

  cmd
    .command('list')
    .description('列出全部配置（密钥自动脱敏）')
    .action(async () => {
      const ctx = buildContext({ configPath: program.opts().config })
      writeResult(maskSettings(ctx.configStore.getSettings()))
    })

  cmd
    .command('import <file>')
    .description('从 JSON 文件批量导入配置')
    .action(async (file: string) => {
      const ctx = buildContext({ configPath: program.opts().config })
      const path = resolveUserPath(file)
      let raw: string
      try { raw = readFileSync(path, 'utf-8') } catch (e) {
        writeErrorAndExit(`读取失败: ${(e as Error).message}`, ExitCode.BadArgs)
      }
      let data: Record<string, unknown>
      try { data = JSON.parse(raw) as Record<string, unknown> } catch (e) {
        writeErrorAndExit(`JSON 解析失败: ${(e as Error).message}`, ExitCode.BadArgs)
      }
      // 顶层字段一一写入 settings
      for (const [k, v] of Object.entries(data)) {
        ctx.configStore.setNestedSetting(k, v)
      }
      writeResult({ ok: true, imported: Object.keys(data).length })
    })

  cmd
    .command('export [file]')
    .description('导出全部配置为 JSON；省略 file 则输出到 stdout（注意含明文密钥）')
    .action(async (file: string | undefined) => {
      const ctx = buildContext({ configPath: program.opts().config })
      const settings = ctx.configStore.getSettings()
      if (file) {
        const path = resolveUserPath(file)
        writeFileSync(path, JSON.stringify(settings, null, 2), 'utf-8')
        writeResult({ ok: true, path })
      } else {
        writeResult(settings)
      }
    })
}
