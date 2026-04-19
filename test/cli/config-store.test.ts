// CLI 版 ConfigStore driver：JSON 文件持久化的基本行为
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { createCliConfigStore } from '../../src/cli/adapters/cli-config-store'

describe('CliConfigStore', () => {
  let dir: string
  let file: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'xlb-cfg-'))
    file = join(dir, 'config.json')
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('嵌套路径 set/get 正常', () => {
    const cs = createCliConfigStore(file)
    cs.setNestedSetting('apiKeys.grasi', 'sk-hello')
    cs.setNestedSetting('network.grasiNode', 'overseas')
    expect(cs.getNestedSetting('apiKeys.grasi')).toBe('sk-hello')
    expect(cs.getNestedSetting('network.grasiNode')).toBe('overseas')
  })

  it('立即落盘到 JSON 文件', () => {
    const cs = createCliConfigStore(file)
    cs.setNestedSetting('apiKeys.grasi', 'sk-abc')
    expect(existsSync(file)).toBe(true)
    const raw = JSON.parse(readFileSync(file, 'utf-8'))
    expect(raw.settings.apiKeys.grasi).toBe('sk-abc')
  })

  it('重开实例能读到旧数据', () => {
    const a = createCliConfigStore(file)
    a.setNestedSetting('apiKeys.grasi', 'sk-xyz')
    const b = createCliConfigStore(file)
    expect(b.getNestedSetting('apiKeys.grasi')).toBe('sk-xyz')
  })

  it('taskQueue/templates/checkpoint 默认空', () => {
    const cs = createCliConfigStore(file)
    expect(cs.getTaskQueue()).toEqual([])
    expect(cs.getTemplates()).toEqual([])
    expect(cs.getCheckpoint()).toBeNull()
  })

  it('模板增删正常', () => {
    const cs = createCliConfigStore(file)
    cs.setTemplates([{ id: 't1', name: 'T1', createdAt: 1, config: {} }])
    expect(cs.getTemplates()).toHaveLength(1)
  })
})
