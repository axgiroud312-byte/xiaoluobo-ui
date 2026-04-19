// CLI 端到端烟雾测试：实际 spawn tsx 跑 CLI，不调用外部 API
// 验证 --help / 只读命令 / --json 输出纯净 / 退出码

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { spawnSync } from 'child_process'
import { mkdtempSync, rmSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'

const CLI = ['npx', 'tsx', '--tsconfig', 'tsconfig.cli.json', 'src/cli/index.ts']
const CWD = '/Users/macmini/Desktop/xiaoluobo-ui'

function run(args: string[]): { stdout: string; stderr: string; code: number } {
  const r = spawnSync(CLI[0], [...CLI.slice(1), ...args], { cwd: CWD, encoding: 'utf-8' })
  return { stdout: r.stdout ?? '', stderr: r.stderr ?? '', code: r.status ?? -1 }
}

let tempDir: string
let configPath: string

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'xlb-e2e-'))
  configPath = join(tempDir, 'cli-config.json')
})

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true })
})

describe('CLI e2e', () => {
  it('--help 退出 0', () => {
    const r = run(['--help'])
    expect(r.code).toBe(0)
    expect(r.stdout).toContain('xlb')
  })

  it('--version 输出版本', () => {
    const r = run(['--version'])
    expect(r.code).toBe(0)
    expect(r.stdout.trim()).toMatch(/\d+\.\d+\.\d+/)
  })

  it('--json models list 输出纯 JSON', () => {
    const r = run(['--json', 'models', 'list'])
    expect(r.code).toBe(0)
    const parsed = JSON.parse(r.stdout)
    expect(parsed.image.map((item: { model: string }) => item.model)).toContain('nano-banana-2')
    expect(parsed.text).toBeDefined()
    expect(parsed.vision).toBeDefined()
  })

  it('--json styles categories 列出当前全部类目', () => {
    const r = run(['--json', 'styles', 'categories'])
    expect(r.code).toBe(0)
    const parsed = JSON.parse(r.stdout)
    expect(parsed).toHaveLength(30)
    expect(parsed[0]).toHaveProperty('styleCount', 20)
  })

  it('config set + get 回环正确且脱敏', () => {
    const set = run(['--config', configPath, '--json', 'config', 'set', 'apiKeys.grasi', 'sk-supersecret99'])
    expect(set.code).toBe(0)
    const parsed = JSON.parse(set.stdout)
    expect(parsed.value).toMatch(/\*\*\*/) // 脱敏

    const get = run(['--config', configPath, '--json', 'config', 'get', 'apiKeys.grasi'])
    expect(get.code).toBe(0)
    expect(JSON.parse(get.stdout)).toMatch(/\*\*\*/)
  })

  it('config set 支持 JSON 值（布尔、数字、对象）', () => {
    const r = run(['--config', configPath, '--json', 'config', 'set', 'output.aspectRatio', '"16:9"'])
    expect(r.code).toBe(0)
    const get = run(['--config', configPath, '--json', 'config', 'get', 'output.aspectRatio'])
    expect(get.stdout.trim()).toBe('"16:9"')
  })

  it('doctor 无密钥时非零退出', () => {
    const fresh = join(tempDir, 'fresh.json')
    const r = run(['--config', fresh, '--json', 'doctor', '--only', 'keys'])
    expect(r.code).toBe(1)
    const parsed = JSON.parse(r.stdout)
    expect(parsed.ok).toBe(false)
    expect(parsed.checks).toHaveLength(2)
  })

  it('task create 缺字段时退出码 2', () => {
    const r = run([
      '--config', configPath, '--json',
      'task', 'create', '--stdin'
    ])
    // stdin 为空 → 走 --stdin 分支但没数据，应退出码 2
    expect(r.code).toBe(2)
  })

  it('checkpoint show 默认为 null', () => {
    const r = run(['--config', configPath, '--json', 'checkpoint', 'show'])
    expect(r.code).toBe(0)
    expect(r.stdout.trim()).toBe('null')
  })

  it('template list 初始空数组', () => {
    const r = run(['--config', configPath, '--json', 'template', 'list'])
    expect(r.code).toBe(0)
    expect(JSON.parse(r.stdout)).toEqual([])
  })
})
