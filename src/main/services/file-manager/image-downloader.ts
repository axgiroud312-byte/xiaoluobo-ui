import { writeFile } from 'fs/promises'
import { Logger } from '../logger/logger'

export class ImageDownloader {
  private logger: Logger

  constructor() {
    this.logger = new Logger('ImageDownloader')
  }

  // 下载图片 URL 到本地文件
  async downloadToFile(url: string, filePath: string): Promise<void> {
    this.logger.debug('下载图片', { url: url.slice(0, 80), filePath })

    const response = await fetch(url)
    if (!response.ok) {
      throw new Error(`下载失败: HTTP ${response.status}`)
    }

    const buffer = Buffer.from(await response.arrayBuffer())

    if (buffer.length === 0) {
      throw new Error('下载的文件为空')
    }

    await writeFile(filePath, buffer)
    this.logger.info('图片已保存', { filePath, size: buffer.length })
  }

  // 批量下载
  async downloadAll(
    urls: string[],
    dir: string,
    startSequence: number
  ): Promise<string[]> {
    const paths: string[] = []

    for (let i = 0; i < urls.length; i++) {
      const seq = String(startSequence + i).padStart(5, '0')
      const filePath = `${dir}/${seq}.png`

      try {
        await this.downloadToFile(urls[i], filePath)
        paths.push(filePath)
      } catch (error) {
        this.logger.error('下载失败，重试一次', error as Error)
        // 重试一次
        try {
          await new Promise(r => setTimeout(r, 2000))
          await this.downloadToFile(urls[i], filePath)
          paths.push(filePath)
        } catch (retryError) {
          this.logger.error('重试仍然失败', retryError as Error)
        }
      }
    }

    return paths
  }
}
