// prompt：调用大语言模型生成 10 组 JSON 提示词
// 用途：只跑提示词这一步；AI 可以先拿到 10 组再决定选哪几组

import { readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import type { Command } from 'commander'
import { buildContext } from '../context'
import { writeResult, writeErrorAndExit, writeInfo } from '../io/output'
import { ExitCode } from '../io/exit-codes'
import { resolveUserPath, resolveUserPaths } from '../util/resolve-paths'
import { readStdinJson } from '../io/stdin'
import { getPlatformPaths } from '@main/platform/paths'
import type { Language, PromptGenerateParams } from '@shared/types/task.types'

interface PromptCliOptions {
  productName?: string
  productParams?: string
  designStyle?: string
  language?: Language
  textModel?: string
  visionModel?: string
  image?: string[]
  templatesDir?: string
  output?: string
  stdin?: boolean
}

export function registerPromptCommand(program: Command): void {
  const cmd = program.command('prompt').description('提示词生成')

  cmd
    .command('generate')
    .description('用大模型生成 10 组 JSON 提示词')
    .option('--product-name <name>', '产品名称')
    .option('--product-params <text>', '产品参数（自由文本）')
    .option('--design-style <style>', '设计风格')
    .option('--language <lang>', '语种: en / ru / es', 'en')
    .option('--text-model <model>', '无图时使用的文字模型', 'qwen-plus')
    .option('--vision-model <model>', '有图时使用的视觉模型', 'qwen3.6-plus')
    .option('--image <path>', '产品图片（可多次）', (v, prev: string[] = []) => [...prev, v], [] as string[])
    .option('--templates-dir <path>', '语言模板目录，默认项目根下 templates/')
    .option('--output <file>', '结果写入 JSON 文件')
    .option('--stdin', '从 stdin 读取 PromptGenerateParams JSON')
    .action(async (opts: PromptCliOptions) => {
      const ctx = buildContext({ configPath: program.opts().config })

      let params: PromptGenerateParams
      if (opts.stdin) {
        const data = await readStdinJson<PromptGenerateParams>()
        if (!data) writeErrorAndExit('stdin 未提供 JSON', ExitCode.BadArgs)
        params = data as PromptGenerateParams
      } else {
        if (!opts.productName || !opts.designStyle) {
          writeErrorAndExit('--product-name 和 --design-style 必填（或使用 --stdin）', ExitCode.BadArgs)
        }
        params = {
          productName: opts.productName!,
          productParams: opts.productParams ?? '',
          productImages: resolveUserPaths(opts.image ?? []),
          designStyle: opts.designStyle!,
          language: (opts.language ?? 'en') as Language,
          textModel: opts.textModel ?? 'qwen-plus',
          visionModel: opts.visionModel ?? 'qwen3.6-plus'
        }
      }

      // 加载语言模板
      const template = await loadTemplate(params.language, opts.templatesDir)
      if (!template) writeErrorAndExit(`语言模板未找到: ${params.language}`, ExitCode.BadArgs)

      const userMessage = `产品名称：${params.productName}\n设计风格：${params.designStyle}\n产品参数：${params.productParams}`

      writeInfo(`调用 DashScope ${params.productImages.length > 0 ? '视觉' : '文本'}模型生成提示词...`)

      let response: { content: string }
      try {
        if (params.productImages.length > 0) {
          const base64Images = await loadBase64Images(params.productImages)
          response = await ctx.dashScope.visionCompletion({
            model: params.visionModel,
            systemMessage: template,
            userMessage,
            images: base64Images
          })
        } else {
          response = await ctx.dashScope.chatCompletion({
            model: params.textModel,
            systemMessage: template,
            userMessage
          })
        }
      } catch (e) {
        writeErrorAndExit(`模型调用失败: ${(e as Error).message}`, ExitCode.ApiError)
      }

      const groups = ctx.dashScope.parsePromptGroups(response!.content)
      if (groups.length === 0) {
        writeErrorAndExit('未解析出有效提示词组；请检查模型返回格式', ExitCode.ApiError, {
          rawPreview: response!.content.slice(0, 500)
        })
      }

      if (opts.output) {
        const outPath = resolveUserPath(opts.output)
        await writeFile(outPath, JSON.stringify(groups, null, 2), 'utf-8')
        writeResult({ ok: true, count: groups.length, path: outPath })
      } else {
        writeResult(groups)
      }
    })
}

// 加载语言模板：CLI 默认从项目根 templates/ 目录读
async function loadTemplate(language: Language, customDir?: string): Promise<string> {
  const fileMap: Record<Language, string> = { en: 'en.txt', ru: 'ru.txt', es: 'es.txt' }
  const fileName = fileMap[language]
  const candidates: string[] = []
  if (customDir) candidates.push(join(resolveUserPath(customDir), fileName))
  const paths = getPlatformPaths()
  candidates.push(join(paths.getUserDataDir(), 'templates', fileName))
  candidates.push(join(paths.getAppRoot(), 'templates', fileName))
  candidates.push(join(paths.getAppRoot(), 'resources', 'templates', fileName))
  const resources = paths.getResourcesDir()
  if (resources) candidates.push(join(resources, 'templates', fileName))

  for (const p of candidates) {
    try {
      return await readFile(p, 'utf-8')
    } catch { /* next */ }
  }
  return ''
}

async function loadBase64Images(paths: string[]): Promise<string[]> {
  const results: string[] = []
  for (const p of paths) {
    try {
      const buf = await readFile(p)
      const ext = (p.split('.').pop() ?? 'png').toLowerCase()
      const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`
      results.push(`data:${mime};base64,${buf.toString('base64')}`)
    } catch { /* 跳过读失败的文件 */ }
  }
  return results
}
