// doctor：环境自检命令
// 检查密钥、网络、保存路径可写、CLI 版本等

import { access, constants, stat } from 'fs/promises'
import { buildContext } from '../context'
import { writeResult } from '../io/output'
import { ExitCode } from '../io/exit-codes'

export interface DoctorCheck {
  name: string
  ok: boolean
  detail: string
}

export interface DoctorOptions {
  only?: string[]  // 限定检查项：keys / network / paths / balance
  configPath?: string
}

export async function runDoctor(options: DoctorOptions): Promise<void> {
  const ctx = buildContext({ configPath: options.configPath })
  const enabled = new Set(options.only ?? ['keys', 'paths', 'balance'])
  const checks: DoctorCheck[] = []

  if (enabled.has('keys')) {
    const grasiKey = ctx.configStore.getNestedSetting('apiKeys.grasi') as string
    const dashKey = ctx.configStore.getNestedSetting('apiKeys.dashscope') as string
    checks.push({
      name: 'apiKeys.grasi',
      ok: !!grasiKey && grasiKey.length > 10,
      detail: grasiKey ? `已配置 (${grasiKey.slice(0, 4)}***)` : '未配置'
    })
    checks.push({
      name: 'apiKeys.dashscope',
      ok: !!dashKey && dashKey.length > 10,
      detail: dashKey ? `已配置 (${dashKey.slice(0, 4)}***)` : '未配置'
    })
  }

  if (enabled.has('paths')) {
    const basePath = ctx.configStore.getNestedSetting('output.basePath') as string
    if (!basePath) {
      checks.push({ name: 'output.basePath', ok: false, detail: '未配置' })
    } else {
      try {
        const st = await stat(basePath)
        if (!st.isDirectory()) {
          checks.push({ name: 'output.basePath', ok: false, detail: `${basePath} 非目录` })
        } else {
          await access(basePath, constants.W_OK)
          checks.push({ name: 'output.basePath', ok: true, detail: `${basePath} 可写` })
        }
      } catch (e) {
        checks.push({
          name: 'output.basePath',
          ok: false,
          detail: `${basePath}: ${(e as Error).message}`
        })
      }
    }
  }

  if (enabled.has('balance')) {
    try {
      // 优先查账户总余额，回退 APIKey 额度
      let credits = 0
      let source: 'account' | 'apikey' = 'apikey'
      try {
        credits = await ctx.grasi.getAccountCredits()
        source = 'account'
      } catch {
        credits = await ctx.grasi.getBalance()
      }
      checks.push({
        name: 'grasi.balance',
        ok: credits > 0,
        detail: `${source === 'account' ? '账户总余额' : 'APIKey额度'}: ${credits} 积分`
      })
    } catch (e) {
      checks.push({
        name: 'grasi.balance',
        ok: false,
        detail: `查询失败: ${(e as Error).message}`
      })
    }
  }

  const allOk = checks.every(c => c.ok)
  writeResult({ ok: allOk, checks })
  // 有失败项用非零退出码让脚本判断；输出已写过，这里不再重复
  if (!allOk) process.exit(ExitCode.Generic)
}
