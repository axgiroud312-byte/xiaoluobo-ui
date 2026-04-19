// models：列出可用模型 / 连通性测试

import type { Command } from 'commander'
import { IMAGE_MODEL_CHAIN, TEXT_MODEL_CHAIN, VISION_MODEL_CHAIN, MODEL_CREDITS } from '@shared/constants/models'
import { writeResult, writeErrorAndExit } from '../io/output'
import { buildContext } from '../context'
import { ExitCode } from '../io/exit-codes'

export function registerModelsCommand(program: Command): void {
  const cmd = program.command('models').description('可用模型列表')

  cmd
    .command('list')
    .description('列出图片/文字/视觉模型；可用 --type 过滤')
    .option('--type <kind>', '模型类型: image / text / vision')
    .action(async (opts) => {
      const imageList = IMAGE_MODEL_CHAIN.map(m => ({ model: m, creditsPerImage: MODEL_CREDITS[m] ?? null }))
      const all = {
        image: imageList,
        text: [...TEXT_MODEL_CHAIN],
        vision: [...VISION_MODEL_CHAIN]
      }
      if (opts.type) {
        const t = opts.type as 'image' | 'text' | 'vision'
        writeResult({ [t]: all[t] })
      } else {
        writeResult(all)
      }
    })

  cmd
    .command('test')
    .description('对阿里云每个文字/视觉模型发一次最小请求，检测连通性')
    .action(async () => {
      try {
        const ctx = buildContext({ configPath: program.opts().config })
        const results: Array<{ model: string; kind: string; ok: boolean; latencyMs: number; error?: string }> = []
        for (const m of TEXT_MODEL_CHAIN) {
          const r = await ctx.dashScope.pingModel(m, false)
          results.push({ model: m, kind: 'text', ...r })
        }
        for (const m of VISION_MODEL_CHAIN) {
          const r = await ctx.dashScope.pingModel(m, true)
          results.push({ model: m, kind: 'vision', ...r })
        }
        writeResult({ results })
      } catch (e) {
        writeErrorAndExit(`检测失败: ${(e as Error).message}`, ExitCode.ApiError)
      }
    })
}
