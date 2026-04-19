// Logger 抽象：通过可替换的 sink 对接底层日志实现
// 默认 sink 写入 console（适合 CLI 等纯 Node 环境）
// GUI 端可通过 setLogSink 替换为 electron-log（见 electron-log-sink.ts）

export interface ILogSink {
  info(text: string, data?: unknown): void
  warn(text: string, data?: unknown): void
  error(text: string, error?: unknown, data?: unknown): void
  debug(text: string, data?: unknown): void
}

const consoleSink: ILogSink = {
  info: (t, d) => (d !== undefined ? console.log(t, d) : console.log(t)),
  warn: (t, d) => (d !== undefined ? console.warn(t, d) : console.warn(t)),
  error: (t, e, d) => {
    if (e && d) console.error(t, e, d)
    else if (e) console.error(t, e)
    else console.error(t)
  },
  debug: (t, d) => (d !== undefined ? console.debug(t, d) : console.debug(t))
}

let globalSink: ILogSink = consoleSink

export function setLogSink(sink: ILogSink): void {
  globalSink = sink
}

export class Logger {
  private scope: string

  constructor(scope = 'App') {
    this.scope = scope
  }

  // 创建带作用域的子 logger
  child(scope: string): Logger {
    return new Logger(`${this.scope}:${scope}`)
  }

  info(message: string, data?: unknown): void {
    globalSink.info(`[${this.scope}] ${message}`, data)
  }

  warn(message: string, data?: unknown): void {
    globalSink.warn(`[${this.scope}] ${message}`, data)
  }

  error(message: string, error?: Error | unknown, data?: unknown): void {
    globalSink.error(`[${this.scope}] ${message}`, error, data)
  }

  debug(message: string, data?: unknown): void {
    globalSink.debug(`[${this.scope}] ${message}`, data)
  }
}

// 全局 logger 实例
export const logger = new Logger()
