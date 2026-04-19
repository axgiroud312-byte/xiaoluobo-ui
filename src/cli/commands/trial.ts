// trial：试生成一张预览图

import { readFile } from 'fs/promises'
import { copyFile } from 'fs/promises'
import type { Command } from 'commander'
import { buildContext } from '../context'
import { writeResult, writeErrorAndExit, writeInfo } from '../io/output'
import { ExitCode } from '../io/exit-codes'
import { resolveUserPath, resolveUserPaths } from '../util/resolve-paths'
import type { PromptGroup, ImageSize } from '@shared/types/task.types'

export function registerTrialCommand(program: Command): void {
  program
    .command('trial')
    .description('用指定提示词组试生成 1 张图片')
    .requiredOption('--prompt-file <file>', 'PromptGroup JSON 文件（含单个组对象）')
    .option('--image-model <model>', '图片模型', 'nano-banana-2')
    .option('--aspect-ratio <ratio>', '图片比例', '1:1')
    .option('--image-size <size>', '图片尺寸: 1K / 2K / 4K', '2K')
    .option('--reference-images <paths...>', '参考产品图（空格分隔）')
    .option('--output <file>', '试生成图保存到此路径')
    .action(async (opts) => {
      const ctx = buildContext({ configPath: program.opts().config })

      let promptGroup: PromptGroup
      try {
        const raw = await readFile(resolveUserPath(opts.promptFile), 'utf-8')
        promptGroup = JSON.parse(raw) as PromptGroup
      } catch (e) {
        writeErrorAndExit(`读取 prompt-file 失败: ${(e as Error).message}`, ExitCode.BadArgs)
      }

      writeInfo('提交试生成任务...')

      try {
        const tmpPath = await ctx.executor.trialGenerate({
          promptGroup: promptGroup!,
          imageModel: opts.imageModel,
          aspectRatio: opts.aspectRatio,
          imageSize: opts.imageSize as ImageSize,
          referenceImages: resolveUserPaths(opts.referenceImages ?? [])
        })

        let finalPath = tmpPath
        if (opts.output) {
          finalPath = resolveUserPath(opts.output)
          await copyFile(tmpPath, finalPath)
        }

        writeResult({ ok: true, path: finalPath })
      } catch (e) {
        writeErrorAndExit(`试生成失败: ${(e as Error).message}`, ExitCode.ApiError)
      }
    })
}
