// balance：查询 GRASI 积分余额

import type { Command } from 'commander'
import { buildContext } from '../context'
import { writeResult, writeErrorAndExit } from '../io/output'
import { ExitCode } from '../io/exit-codes'

export function registerBalanceCommand(program: Command): void {
  program
    .command('balance')
    .description('查询 GRASI 账户余额')
    .action(async () => {
      try {
        const ctx = buildContext({ configPath: program.opts().config })
        // 优先查账户总余额（需要 token），否则回退查 APIKey 额度
        let credits = 0
        let source: 'account' | 'apikey' = 'apikey'
        try {
          credits = await ctx.grasi.getAccountCredits()
          source = 'account'
        } catch {
          credits = await ctx.grasi.getBalance()
        }
        writeResult({ provider: 'grasi', credits, source })
      } catch (e) {
        writeErrorAndExit(`查询余额失败: ${(e as Error).message}`, ExitCode.ApiError)
      }
    })
}
