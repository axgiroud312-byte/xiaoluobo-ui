import { mkdtemp, realpath, rm, symlink, writeFile } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'
import { afterEach, describe, expect, it } from 'vitest'
import { resolveAuthorizedSafeFilePath } from '../../src/main/platform/safe-file'

const tempDirs: string[] = []

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
})

async function createTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

describe('resolveAuthorizedSafeFilePath', () => {
  it('允许读取授权目录中的常规图片文件', async () => {
    const baseDir = await createTempDir('safe-file-allowed-')
    const imagePath = join(baseDir, 'cover.png')
    await writeFile(imagePath, 'png-data')
    const realImagePath = await realpath(imagePath)

    await expect(resolveAuthorizedSafeFilePath(imagePath, [baseDir])).resolves.toBe(realImagePath)
  })

  it('拒绝读取通过符号链接逃逸到授权目录外的文件', async () => {
    const baseDir = await createTempDir('safe-file-base-')
    const secretDir = await createTempDir('safe-file-secret-')
    const secretPath = join(secretDir, 'secret.txt')
    const symlinkPath = join(baseDir, 'cover.png')

    await writeFile(secretPath, 'top-secret')
    await symlink(secretPath, symlinkPath)

    await expect(resolveAuthorizedSafeFilePath(symlinkPath, [baseDir])).resolves.toBeNull()
  })
})
