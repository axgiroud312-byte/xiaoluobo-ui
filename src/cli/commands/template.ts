// template：任务配置模板增删查

import { readFileSync } from 'fs'
import type { Command } from 'commander'
import { buildContext } from '../context'
import { writeResult, writeErrorAndExit } from '../io/output'
import { ExitCode } from '../io/exit-codes'
import { resolveUserPath } from '../util/resolve-paths'
import { readStdinJson } from '../io/stdin'
import type { TaskConfig } from '@shared/types/task.types'

export function registerTemplateCommand(program: Command): void {
  const cmd = program.command('template').description('任务配置模板')

  cmd
    .command('list')
    .description('列出全部模板')
    .action(async () => {
      const ctx = buildContext({ configPath: program.opts().config })
      writeResult(ctx.templates.list())
    })

  cmd
    .command('save <name>')
    .description('保存当前配置为模板；--from 指定配置 JSON 文件，或从 stdin 读')
    .option('--from <file>', '配置 JSON 文件')
    .action(async (name: string, opts) => {
      const ctx = buildContext({ configPath: program.opts().config })
      let config: Partial<TaskConfig> | null = null
      if (opts.from) {
        const path = resolveUserPath(opts.from)
        try {
          config = JSON.parse(readFileSync(path, 'utf-8')) as Partial<TaskConfig>
        } catch (e) {
          writeErrorAndExit(`读取配置失败: ${(e as Error).message}`, ExitCode.BadArgs)
        }
      } else {
        config = await readStdinJson<Partial<TaskConfig>>()
      }
      if (!config) writeErrorAndExit('需要通过 --from 或 stdin 提供配置', ExitCode.BadArgs)
      const id = ctx.templates.save(name, config as Partial<TaskConfig>)
      writeResult({ ok: true, id, name })
    })

  cmd
    .command('load <id>')
    .description('加载模板输出为 JSON')
    .action(async (id: string) => {
      const ctx = buildContext({ configPath: program.opts().config })
      const config = ctx.templates.load(id)
      if (!config) writeErrorAndExit(`模板不存在: ${id}`, ExitCode.BadArgs)
      writeResult(config)
    })

  cmd
    .command('delete <id>')
    .description('删除模板')
    .action(async (id: string) => {
      const ctx = buildContext({ configPath: program.opts().config })
      ctx.templates.delete(id)
      writeResult({ ok: true, id })
    })
}
