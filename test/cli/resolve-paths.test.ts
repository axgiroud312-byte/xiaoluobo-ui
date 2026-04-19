import { describe, it, expect } from 'vitest'
import { homedir } from 'os'
import { resolve } from 'path'
import { resolveUserPath, resolveUserPaths } from '../../src/cli/util/resolve-paths'

describe('resolveUserPath', () => {
  it('展开 ~ 前缀', () => {
    expect(resolveUserPath('~/Desktop')).toBe(resolve(homedir(), 'Desktop'))
    expect(resolveUserPath('~')).toBe(resolve(homedir()))
  })

  it('绝对路径原样返回', () => {
    expect(resolveUserPath('/tmp/x')).toBe('/tmp/x')
  })

  it('相对路径基于 cwd', () => {
    expect(resolveUserPath('./foo.txt')).toBe(resolve(process.cwd(), 'foo.txt'))
  })

  it('批量处理', () => {
    const out = resolveUserPaths(['~/a', './b'])
    expect(out[0]).toBe(resolve(homedir(), 'a'))
    expect(out[1]).toBe(resolve(process.cwd(), 'b'))
  })

  it('空字符串原样返回', () => {
    expect(resolveUserPath('')).toBe('')
  })
})
