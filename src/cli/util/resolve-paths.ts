import { homedir } from 'os'
import { resolve, isAbsolute } from 'path'

// 把用户传入的路径规范化：支持 ~、相对路径、绝对路径
export function resolveUserPath(p: string): string {
  if (!p) return p
  if (p.startsWith('~')) {
    return resolve(homedir(), p.slice(1).replace(/^[\/\\]/, ''))
  }
  if (isAbsolute(p)) return p
  return resolve(process.cwd(), p)
}

// 批量规范化路径
export function resolveUserPaths(paths: string[]): string[] {
  return paths.map(resolveUserPath)
}
