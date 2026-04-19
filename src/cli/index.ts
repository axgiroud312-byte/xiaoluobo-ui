#!/usr/bin/env node
// xlb CLI 入口：解析全局 flags 并分发到各子命令
// 机器友好：默认 human 输出，--json / --ndjson 切换；所有日志到 stderr

import { Command } from 'commander'
import { installCliLogger } from './adapters/cli-logger'
import { setOutputOptions, writeErrorAndExit } from './io/output'
import { ExitCode } from './io/exit-codes'
import { registerConfigCommand } from './commands/config'
import { registerTemplateCommand } from './commands/template'
import { registerTaskCommand } from './commands/task'
import { registerPromptCommand } from './commands/prompt'
import { registerTrialCommand } from './commands/trial'
import { registerGenerateCommand } from './commands/generate'
import { registerBalanceCommand } from './commands/balance'
import { registerCheckpointCommand } from './commands/checkpoint'
import { registerStylesCommand } from './commands/styles'
import { registerModelsCommand } from './commands/models'
import { runDoctor } from './commands/doctor'

const VERSION = '1.0.0'

const program = new Command()

program
  .name('xlb')
  .description('小萝卜 CLI：跨境电商 AI 详情页批量生成（AI 调用友好）')
  .version(VERSION, '-V, --version')
  .option('--json', '输出结构化 JSON（机读）')
  .option('--ndjson', '长任务事件流输出 NDJSON（每行一个事件）')
  .option('-q, --quiet', '抑制进度与提示输出')
  .option('-v, --verbose', '输出 debug 日志')
  .option('--config <path>', '指定配置文件路径（默认 ~/Library/Application Support/xiaoluobo-ui/cli-config.json）')
  .option('--no-color', '禁用彩色输出')
  .hook('preAction', (cmd) => {
    const opts = cmd.opts()
    const mode = opts.ndjson ? 'ndjson' : opts.json ? 'json' : 'human'
    setOutputOptions({
      mode,
      quiet: !!opts.quiet,
      verbose: !!opts.verbose,
      color: opts.color !== false
    })
    // JSON/NDJSON 模式默认压制业务日志（避免污染机读输出）；--verbose 可覆盖
    const suppressInfo = (mode === 'json' || mode === 'ndjson') && !opts.verbose
    installCliLogger({
      verbose: !!opts.verbose,
      quiet: !!opts.quiet || suppressInfo
    })
  })

// doctor：环境自检
program
  .command('doctor')
  .description('环境自检：密钥/路径/余额')
  .option('--only <items>', '限定检查项，逗号分隔: keys,paths,balance', (v) => v.split(','))
  .action(async (opts) => {
    const global = program.opts()
    await runDoctor({ only: opts.only, configPath: global.config })
  })

registerConfigCommand(program)
registerTemplateCommand(program)
registerTaskCommand(program)
registerPromptCommand(program)
registerTrialCommand(program)
registerGenerateCommand(program)
registerBalanceCommand(program)
registerCheckpointCommand(program)
registerStylesCommand(program)
registerModelsCommand(program)

// 全局错误处理：把未捕获异常转为规范的退出码 + JSON 错误
process.on('uncaughtException', (err) => {
  writeErrorAndExit(`未捕获异常: ${err.message}`, ExitCode.Generic, { stack: err.stack })
})
process.on('unhandledRejection', (reason) => {
  const msg = reason instanceof Error ? reason.message : String(reason)
  writeErrorAndExit(`未处理 Promise 拒绝: ${msg}`, ExitCode.Generic)
})

// SIGINT：优雅取消执行器并退出 4
process.on('SIGINT', () => {
  process.stderr.write('\n收到 SIGINT，正在取消...\n')
  try {
    // 尝试取消任务（如果 context 已初始化）
    const { getContext } = require('./context') as typeof import('./context')
    try {
      getContext().executor.cancel()
      getContext().queue.persistNow()
    } catch { /* context 未初始化也无妨 */ }
  } catch { /* ignore */ }
  process.exit(ExitCode.Cancelled)
})

program.parseAsync(process.argv).catch((err) => {
  const msg = err instanceof Error ? err.message : String(err)
  writeErrorAndExit(msg, ExitCode.Generic)
})
