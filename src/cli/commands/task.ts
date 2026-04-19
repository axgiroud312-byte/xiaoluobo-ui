// task：任务全生命周期 create/run/watch/pause/resume/cancel/list/show/estimate

import { readFile } from 'fs/promises'
import type { Command } from 'commander'
import { buildContext } from '../context'
import { writeResult, writeErrorAndExit, writeEvent, writeInfo } from '../io/output'
import { ExitCode } from '../io/exit-codes'
import { resolveUserPath } from '../util/resolve-paths'
import { readStdinJson } from '../io/stdin'
import type {
  TaskConfig, TaskProgress, TaskResult, TaskError, ModelSwitchInfo
} from '@shared/types/task.types'

// 校验最小 TaskConfig 字段；返回错误列表
function validateTaskConfig(c: Partial<TaskConfig>): string[] {
  const errs: string[] = []
  const required: (keyof TaskConfig)[] = [
    'productImages', 'productNumber', 'productName', 'language',
    'designStyle', 'productParams', 'runCount', 'aspectRatio',
    'imageSize', 'randomStyle', 'imageModel', 'textModel', 'visionModel', 'titleConfig'
  ]
  for (const k of required) {
    if (c[k] === undefined || c[k] === null) errs.push(`缺少字段: ${k}`)
  }
  if (typeof c.runCount === 'number' && c.runCount < 1) errs.push('runCount 必须 >= 1')
  return errs
}

export function registerTaskCommand(program: Command): void {
  const cmd = program.command('task').description('任务管理')

  // create
  cmd
    .command('create')
    .description('创建任务，返回 taskId；--config 指定 JSON 文件，或 --stdin 读')
    .option('--config <file>', 'TaskConfig JSON 文件')
    .option('--stdin', '从 stdin 读取 TaskConfig JSON')
    .action(async (opts) => {
      const ctx = buildContext({ configPath: program.opts().config })
      let config: Partial<TaskConfig> | null = null
      if (opts.config) {
        try {
          config = JSON.parse(await readFile(resolveUserPath(opts.config), 'utf-8')) as Partial<TaskConfig>
        } catch (e) {
          writeErrorAndExit(`读取配置失败: ${(e as Error).message}`, ExitCode.BadArgs)
        }
      } else if (opts.stdin) {
        config = await readStdinJson<Partial<TaskConfig>>()
      } else {
        writeErrorAndExit('需要 --config 或 --stdin 提供任务配置', ExitCode.BadArgs)
      }

      if (!config) {
        writeErrorAndExit('未读到任务配置（stdin 为空？）', ExitCode.BadArgs)
      }

      const errs = validateTaskConfig(config!)
      if (errs.length > 0) {
        writeErrorAndExit('TaskConfig 校验失败', ExitCode.BadArgs, { errors: errs })
      }

      const id = ctx.queue.enqueue(config as TaskConfig)
      writeResult({ ok: true, id })
    })

  // list
  cmd
    .command('list')
    .description('列出全部任务；--status 过滤')
    .option('--status <s>', '任务状态过滤: pending/running/completed/failed/paused/cancelled')
    .action(async (opts) => {
      const ctx = buildContext({ configPath: program.opts().config })
      const list = ctx.queue.getAll().filter(t => !opts.status || t.status === opts.status)
      writeResult(list)
    })

  // show
  cmd
    .command('show <id>')
    .description('显示任务详情')
    .action(async (id: string) => {
      const ctx = buildContext({ configPath: program.opts().config })
      const task = ctx.queue.getAll().find(t => t.id === id)
      if (!task) writeErrorAndExit(`任务不存在: ${id}`, ExitCode.BadArgs)
      writeResult(task)
    })

  // estimate
  cmd
    .command('estimate')
    .description('预估未完成任务的费用与余额')
    .action(async () => {
      const ctx = buildContext({ configPath: program.opts().config })
      try {
        const result = await ctx.executor.estimateCost()
        writeResult(result)
        if (!result.sufficient) process.exit(ExitCode.InsufficientBalance)
      } catch (e) {
        writeErrorAndExit(`预估失败: ${(e as Error).message}`, ExitCode.ApiError)
      }
    })

  // run
  cmd
    .command('run [ids...]')
    .description('运行待执行任务（默认全部）；阻塞直到完成')
    .option('--all', '运行队列中全部 pending 任务（默认行为）')
    .option('--yes', '跳过余额不足确认（余额不足则直接退出 5）')
    .action(async (ids: string[], opts) => {
      const ctx = buildContext({ configPath: program.opts().config })

      // 注册事件 → NDJSON 输出
      ctx.executor.onProgress((p: TaskProgress) => {
        writeEvent({
          type: 'progress',
          taskId: p.taskId,
          phase: p.phase,
          outer: p.outerLoop,
          inner: p.innerLoop,
          group: p.currentGroup,
          percent: p.overallPercent,
          message: p.message
        })
      })
      ctx.executor.onComplete((r: TaskResult) => {
        writeEvent({
          type: 'complete',
          taskId: r.taskId,
          outputPath: r.outputPath,
          imageCount: r.imageCount,
          duration: r.duration
        })
      })
      ctx.executor.onError((err: TaskError) => {
        writeEvent({
          type: 'error',
          taskId: err.taskId,
          phase: err.phase,
          model: err.model,
          message: err.message,
          retryable: err.retryable
        })
      })
      ctx.executor.getRetryManager().onModelSwitched((info: ModelSwitchInfo) => {
        writeEvent({
          type: 'model-switched',
          modelType: info.type,
          fromModel: info.fromModel,
          toModel: info.toModel,
          reason: info.reason
        })
      })

      // 如果传了 ids，把队列里其他 pending 任务标记为 paused 避免被执行
      if (ids && ids.length > 0) {
        const wanted = new Set(ids)
        for (const t of ctx.queue.getAll()) {
          if (t.status === 'pending' && !wanted.has(t.id)) {
            ctx.queue.pause(t.id)
          }
        }
      }

      // 检查余额
      try {
        const est = await ctx.executor.estimateCost()
        if (!est.sufficient && !opts.yes) {
          writeErrorAndExit(
            `余额不足：需 ${est.estimatedCredits}，当前 ${est.currentBalance}（加 --yes 强制运行）`,
            ExitCode.InsufficientBalance,
            est
          )
        }
      } catch { /* 预估失败不阻塞 */ }

      writeInfo('开始执行...')
      await ctx.executor.runAll()

      // 如果改动过状态，恢复 paused 任务为 pending
      if (ids && ids.length > 0) {
        for (const t of ctx.queue.getAll()) {
          if (t.status === 'paused') ctx.queue.resume(t.id)
        }
      }

      writeInfo('全部任务执行结束')
    })

  // pause
  cmd
    .command('pause')
    .description('暂停执行器（下一个任务边界生效）')
    .action(async () => {
      const ctx = buildContext({ configPath: program.opts().config })
      ctx.executor.pause()
      writeResult({ ok: true })
    })

  // resume
  cmd
    .command('resume')
    .description('恢复执行器')
    .action(async () => {
      const ctx = buildContext({ configPath: program.opts().config })
      await ctx.executor.resume()
      writeResult({ ok: true })
    })

  // cancel
  cmd
    .command('cancel <id>')
    .description('取消任务')
    .action(async (id: string) => {
      const ctx = buildContext({ configPath: program.opts().config })
      ctx.queue.cancel(id)
      ctx.executor.cancelTask(id)
      writeResult({ ok: true, id })
    })

  // remove
  cmd
    .command('remove <id>')
    .description('从队列中删除任务')
    .action(async (id: string) => {
      const ctx = buildContext({ configPath: program.opts().config })
      ctx.queue.remove(id)
      writeResult({ ok: true, id })
    })
}
