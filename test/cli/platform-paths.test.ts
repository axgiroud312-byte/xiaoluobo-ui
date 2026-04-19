// 平台路径抽象：默认实现 + 注入覆盖
import { describe, it, expect, afterEach } from 'vitest'
import { tmpdir } from 'os'
import { getPlatformPaths, setPlatformPaths } from '../../src/main/platform/paths'

describe('platform paths', () => {
  afterEach(() => {
    // 还原默认实现
    setPlatformPaths({
      getTempDir: () => tmpdir(),
      getAppRoot: () => process.cwd(),
      getUserDataDir: () => process.cwd(),
      getResourcesDir: () => process.resourcesPath ?? null
    })
  })

  it('默认 getTempDir 是 os.tmpdir', () => {
    expect(getPlatformPaths().getTempDir()).toBe(tmpdir())
  })

  it('默认 getAppRoot 是 cwd', () => {
    expect(getPlatformPaths().getAppRoot()).toBe(process.cwd())
  })

  it('可注入自定义实现', () => {
    setPlatformPaths({
      getTempDir: () => '/custom/tmp',
      getAppRoot: () => '/custom/root',
      getUserDataDir: () => '/custom/user-data',
      getResourcesDir: () => null
    })
    expect(getPlatformPaths().getTempDir()).toBe('/custom/tmp')
    expect(getPlatformPaths().getAppRoot()).toBe('/custom/root')
    expect(getPlatformPaths().getUserDataDir()).toBe('/custom/user-data')
    expect(getPlatformPaths().getResourcesDir()).toBeNull()
  })
})
