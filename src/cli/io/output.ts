// CLI 输出抽象：human / json / ndjson 三种模式
// 约定：stdout 只输出业务数据；日志、进度、提示全部到 stderr（ndjson 模式除外）

import { ExitCode, type ExitCodeValue } from './exit-codes'

export type OutputMode = 'human' | 'json' | 'ndjson'

export interface OutputOptions {
  mode: OutputMode
  quiet: boolean
  verbose: boolean
  color: boolean
}

let opts: OutputOptions = { mode: 'human', quiet: false, verbose: false, color: true }

export function setOutputOptions(next: Partial<OutputOptions>): void {
  opts = { ...opts, ...next }
}

export function getOutputOptions(): OutputOptions {
  return opts
}

// 打印业务结果到 stdout
export function writeResult(data: unknown): void {
  if (opts.mode === 'json' || opts.mode === 'ndjson') {
    process.stdout.write(JSON.stringify(data) + '\n')
    return
  }
  if (typeof data === 'string') {
    process.stdout.write(data + '\n')
    return
  }
  process.stdout.write(JSON.stringify(data, null, 2) + '\n')
}

// 打印 NDJSON 事件（一行一个）到 stdout
export function writeEvent(event: Record<string, unknown>): void {
  if (opts.mode === 'ndjson') {
    process.stdout.write(JSON.stringify(event) + '\n')
  } else if (!opts.quiet) {
    // 人读模式下把事件简化为一行日志到 stderr
    const { type, message, percent } = event as { type?: string; message?: string; percent?: number }
    const prefix = type ? `[${type}]` : ''
    const pct = typeof percent === 'number' ? ` ${percent}%` : ''
    process.stderr.write(`${prefix}${pct} ${message ?? ''}\n`)
  }
}

// 进度/日志输出（只到 stderr，不污染业务 stdout）
export function writeInfo(msg: string): void {
  if (opts.quiet) return
  process.stderr.write(msg + '\n')
}

export function writeWarn(msg: string): void {
  if (opts.quiet) return
  process.stderr.write(`warn: ${msg}\n`)
}

export function writeDebug(msg: string): void {
  if (!opts.verbose) return
  process.stderr.write(`debug: ${msg}\n`)
}

// 失败退出：机读模式下输出 JSON，人读输出红色（如需要）文本
export function writeErrorAndExit(
  message: string,
  code: ExitCodeValue = ExitCode.Generic,
  detail?: unknown
): never {
  if (opts.mode === 'json' || opts.mode === 'ndjson') {
    process.stderr.write(JSON.stringify({ error: message, code, detail }) + '\n')
  } else {
    process.stderr.write(`error: ${message}\n`)
    if (detail !== undefined && opts.verbose) {
      process.stderr.write(JSON.stringify(detail, null, 2) + '\n')
    }
  }
  process.exit(code)
}
