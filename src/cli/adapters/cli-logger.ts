// CLI 版 Logger sink：写到 stderr（避免污染业务 stdout）
// 同时根据 verbose 模式决定是否输出 debug

import { setLogSink, type ILogSink } from '@main/services/logger/logger'

export interface CliLoggerOptions {
  verbose: boolean
  quiet: boolean
}

export function installCliLogger(opts: CliLoggerOptions): void {
  const sink: ILogSink = {
    info: (t, d) => {
      if (opts.quiet) return
      process.stderr.write(`${t}${formatData(d)}\n`)
    },
    warn: (t, d) => {
      if (opts.quiet) return
      process.stderr.write(`${t}${formatData(d)}\n`)
    },
    error: (t, e, d) => {
      const parts = [t]
      if (e) parts.push(formatError(e))
      if (d !== undefined) parts.push(formatData(d))
      process.stderr.write(parts.join(' ') + '\n')
    },
    debug: (t, d) => {
      if (!opts.verbose) return
      process.stderr.write(`${t}${formatData(d)}\n`)
    }
  }
  setLogSink(sink)
}

function formatData(d: unknown): string {
  if (d === undefined) return ''
  try {
    return ' ' + JSON.stringify(d)
  } catch {
    return ' [unserializable]'
  }
}

function formatError(e: unknown): string {
  if (e instanceof Error) return e.message
  return String(e)
}
