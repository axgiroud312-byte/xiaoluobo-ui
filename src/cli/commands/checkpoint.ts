// checkpoint：中断恢复检查点

import type { Command } from 'commander'
import { buildContext } from '../context'
import { writeResult } from '../io/output'

export function registerCheckpointCommand(program: Command): void {
  const cmd = program.command('checkpoint').description('检查点（中断恢复）')

  cmd
    .command('show')
    .description('显示当前检查点；无则返回 null')
    .action(async () => {
      const ctx = buildContext({ configPath: program.opts().config })
      writeResult(ctx.configStore.getCheckpoint())
    })

  cmd
    .command('clear')
    .description('清除当前检查点')
    .action(async () => {
      const ctx = buildContext({ configPath: program.opts().config })
      ctx.configStore.setCheckpoint(null)
      writeResult({ ok: true })
    })
}
