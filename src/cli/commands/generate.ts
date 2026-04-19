// generate：一把梭
// 从 TaskConfig 出发，创建任务 → 运行 → 输出结果路径
// 相当于 task create + task run 组合；适合 AI 一条命令完成全流程

import { readFile } from 'fs/promises'
import type { Command } from 'commander'
import { buildContext } from '../context'
import { writeResult, writeErrorAndExit, writeEvent, writeInfo } from '../io/output'
import { ExitCode } from '../io/exit-codes'
import { resolveUserPath } from '../util/resolve-paths'
import { readStdinJson } from '../io/stdin'
import type { TaskConfig, TaskProgress, TaskResult, TaskError, ModelSwitchInfo } from '@shared/types/task.types'

export function registerGenerateCommand(program: Command): void {
  program
    .command('generate')
    .description('一把梭：从 TaskConfig 到最终图片，全部跑完')
    .option('--config <file>', 'TaskConfig JSON 文件')
    .option('--stdin', '从 stdin 读取 TaskConfig')
    .option('--select-groups <ids>', '只跑指定提示词组 ID，逗号分隔（如 1,3,5）')
    .option('--select-all', '生成全部 10 组')
    .option('--select-random <n>', '从 10 组中随机选 N 组', (v) => parseInt(v, 10))
    .option('--dry-run', '只打印执行计划，不真正调用 API')
    .option('--yes', '余额不足时强制执行')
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

      // 根据 --select-* 填充 selectedGroupIds
      const cfg = config as TaskConfig
      if (opts.selectGroups) {
        cfg.selectedGroupIds = String(opts.selectGroups).split(',').map(s => parseInt(s.trim(), 10)).filter(n => !isNaN(n))
      } else if (opts.selectAll) {
        cfg.selectedGroupIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
      } else if (opts.selectRandom) {
        const all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
        all.sort(() => Math.random() - 0.5)
        cfg.selectedGroupIds = all.slice(0, opts.selectRandom)
      }

      // dry-run：只回显计划
      if (opts.dryRun) {
        writeResult({
          plan: {
            productNumber: cfg.productNumber,
            runCount: cfg.runCount,
            selectedGroups: cfg.selectedGroupIds ?? '(首次运行时由模型返回 10 组)',
            estimatedImages: (cfg.selectedGroupIds?.length ?? 10) * (cfg.runCount ?? 1),
            imageModel: cfg.imageModel,
            textModel: cfg.textModel,
            savePath: ctx.configStore.getNestedSetting('output.basePath')
          }
        })
        return
      }

      // 入队
      const id = ctx.queue.enqueue(cfg)
      writeInfo(`任务已入队: ${id}`)

      // 订阅事件
      ctx.executor.onProgress((p: TaskProgress) => {
        writeEvent({
          type: 'progress',
          taskId: p.taskId, phase: p.phase,
          outer: p.outerLoop, inner: p.innerLoop, group: p.currentGroup,
          percent: p.overallPercent, message: p.message
        })
      })

      let finalResult: TaskResult | null = null
      ctx.executor.onComplete((r: TaskResult) => {
        if (r.taskId === id) finalResult = r
        writeEvent({
          type: 'complete',
          taskId: r.taskId, outputPath: r.outputPath,
          imageCount: r.imageCount, duration: r.duration
        })
      })
      ctx.executor.onError((err: TaskError) => {
        writeEvent({
          type: 'error',
          taskId: err.taskId, phase: err.phase,
          model: err.model, message: err.message, retryable: err.retryable
        })
      })
      ctx.executor.getRetryManager().onModelSwitched((info: ModelSwitchInfo) => {
        writeEvent({
          type: 'model-switched',
          modelType: info.type, fromModel: info.fromModel, toModel: info.toModel, reason: info.reason
        })
      })

      // 余额检查
      try {
        const est = await ctx.executor.estimateCost()
        if (!est.sufficient && !opts.yes) {
          writeErrorAndExit(
            `余额不足：需 ${est.estimatedCredits}，当前 ${est.currentBalance}（加 --yes 强制运行）`,
            ExitCode.InsufficientBalance, est
          )
        }
      } catch { /* 预估失败不阻塞 */ }

      await ctx.executor.runAll()

      // 输出最终结果
      if (finalResult) {
        writeResult({
          ok: true,
          taskId: id,
          outputPath: (finalResult as TaskResult).outputPath,
          imageCount: (finalResult as TaskResult).imageCount,
          duration: (finalResult as TaskResult).duration
        })
      } else {
        writeResult({ ok: false, taskId: id, reason: '任务未完成' })
        process.exit(ExitCode.Generic)
      }
    })
}
