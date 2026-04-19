import { realpath } from 'fs/promises'
import { extname, resolve, sep } from 'path'

export const SAFE_FILE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'])

function normalizeForComparison(targetPath: string): string {
  const normalized = resolve(targetPath)
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized
}

function isPathInsideDir(filePath: string, dirPath: string): boolean {
  const file = normalizeForComparison(filePath)
  const dir = normalizeForComparison(dirPath)
  const withSep = dir.endsWith(sep) ? dir : `${dir}${sep}`
  return file.startsWith(withSep)
}

async function canonicalizeExistingPath(targetPath: string): Promise<string | null> {
  try {
    return normalizeForComparison(await realpath(targetPath))
  } catch {
    return null
  }
}

async function canonicalizeDir(dirPath: string): Promise<string> {
  try {
    return normalizeForComparison(await realpath(dirPath))
  } catch {
    return normalizeForComparison(dirPath)
  }
}

export async function resolveAuthorizedSafeFilePath(
  filePath: string,
  allowedDirs: string[]
): Promise<string | null> {
  const requestedPath = resolve(filePath)
  const extension = extname(requestedPath).toLowerCase()
  if (!SAFE_FILE_EXTENSIONS.has(extension)) return null

  const canonicalFilePath = await canonicalizeExistingPath(requestedPath)
  if (!canonicalFilePath) return null

  for (const dir of allowedDirs) {
    const canonicalDir = await canonicalizeDir(dir)
    if (isPathInsideDir(canonicalFilePath, canonicalDir)) {
      return canonicalFilePath
    }
  }

  return null
}
