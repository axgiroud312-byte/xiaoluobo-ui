import log from 'electron-log'

// 配置 electron-log
log.transports.file.maxSize = 5 * 1024 * 1024 // 5MB
log.transports.file.format = '[{y}-{m}-{d} {h}:{i}:{s}] [{level}] {text}'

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
    if (data) {
      log.info(`[${this.scope}] ${message}`, data)
    } else {
      log.info(`[${this.scope}] ${message}`)
    }
  }

  warn(message: string, data?: unknown): void {
    if (data) {
      log.warn(`[${this.scope}] ${message}`, data)
    } else {
      log.warn(`[${this.scope}] ${message}`)
    }
  }

  error(message: string, error?: Error | unknown, data?: unknown): void {
    if (error && data) {
      log.error(`[${this.scope}] ${message}`, error, data)
    } else if (error) {
      log.error(`[${this.scope}] ${message}`, error)
    } else {
      log.error(`[${this.scope}] ${message}`)
    }
  }

  debug(message: string, data?: unknown): void {
    if (data) {
      log.debug(`[${this.scope}] ${message}`, data)
    } else {
      log.debug(`[${this.scope}] ${message}`)
    }
  }
}

// 全局 logger 实例
export const logger = new Logger()
