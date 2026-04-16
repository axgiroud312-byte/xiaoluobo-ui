import { mkdir, writeFile } from 'fs/promises'
import { existsSync, readdirSync } from 'fs'
import { join } from 'path'
import { Logger } from '../logger/logger'

export class OutputWriter {
  private logger: Logger

  constructor() {
    this.logger = new Logger('OutputWriter')
  }

  // 创建外层任务文件夹，返回路径
  async initTaskDir(basePath: string, productNumber: string, outerIndex: number): Promise<string> {
    const dirName = `${productNumber}-${String(outerIndex).padStart(3, '0')}`
    const fullPath = join(basePath, dirName)
    await mkdir(fullPath, { recursive: true })
    this.logger.info('创建任务目录', { path: fullPath })
    return fullPath
  }

  // 创建内层循环子目录，返回路径
  async initIterationDir(
    taskDir: string,
    productNumber: string,
    outerIndex: number,
    innerIndex: number
  ): Promise<string> {
    const dirName = `${productNumber}-${String(outerIndex).padStart(3, '0')}-${String(innerIndex).padStart(2, '0')}`
    const fullPath = join(taskDir, dirName)
    await mkdir(fullPath, { recursive: true })
    this.logger.debug('创建迭代目录', { path: fullPath })
    return fullPath
  }

  // 获取指定目录下的下一个可用序号
  getNextSequence(dir: string): number {
    if (!existsSync(dir)) return 1

    const files = readdirSync(dir).filter(f => f.endsWith('.png'))
    if (files.length === 0) return 1

    // 从文件名中提取最大序号
    const maxSeq = files.reduce((max, f) => {
      const num = parseInt(f.replace('.png', ''), 10)
      return isNaN(num) ? max : Math.max(max, num)
    }, 0)

    return maxSeq + 1
  }

  // 保存标题到任务文件夹
  async saveTitles(taskDir: string, titles: string[]): Promise<string> {
    const filePath = join(taskDir, 'titles.txt')
    const content = titles.join('\n')
    await writeFile(filePath, content, 'utf-8')
    this.logger.info('标题已保存', { path: filePath, count: titles.length })
    return filePath
  }
}
