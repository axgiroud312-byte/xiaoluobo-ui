// Electron 端 Logger sink 注入：import 此文件即把日志对接到 electron-log
// 仅 Electron 主进程入口引用，CLI 不 import 此文件

import log from 'electron-log'
import { setLogSink, type ILogSink } from './logger'

log.transports.file.maxSize = 5 * 1024 * 1024 // 5MB
log.transports.file.format = '[{y}-{m}-{d} {h}:{i}:{s}] [{level}] {text}'

const electronSink: ILogSink = {
  info: (t, d) => (d !== undefined ? log.info(t, d) : log.info(t)),
  warn: (t, d) => (d !== undefined ? log.warn(t, d) : log.warn(t)),
  error: (t, e, d) => {
    if (e && d) log.error(t, e, d)
    else if (e) log.error(t, e)
    else log.error(t)
  },
  debug: (t, d) => (d !== undefined ? log.debug(t, d) : log.debug(t))
}

setLogSink(electronSink)
