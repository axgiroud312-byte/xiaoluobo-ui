/**
 * 端到端 API 链路测试
 * 测试流程：阿里云提示词生成 → GRASI 生图 → 下载图片
 * 运行：node test/e2e-api-test.mjs
 */

import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'

// ── API 密钥 ──
const DASHSCOPE_KEY = 'sk-4408a7ed1b814e25977f43aca383a127'
const GRASI_KEY = 'sk-06b4c3c1f3e64d05a6d7fb1f3d32c905'

// ── 配置 ──
const DASHSCOPE_BASE = 'https://dashscope.aliyuncs.com/compatible-mode/v1'
const GRASI_BASE = 'https://grsai.dakka.com.cn'
const OUTPUT_DIR = join(import.meta.dirname, 'e2e-output')

function log(tag, msg, data) {
  const ts = new Date().toLocaleTimeString()
  console.log(`[${ts}] [${tag}] ${msg}`, data ? JSON.stringify(data, null, 2).slice(0, 500) : '')
}

// ── Step 1: 阿里云生成提示词 ──
async function generatePrompts() {
  log('Step1', '开始生成提示词（阿里云 Qwen）...')

  const systemMessage = '你是一个专业的电商详情页设计师。根据用户提供的产品信息和设计风格，生成1组详情页图片的JSON描述。只输出1组JSON对象，不要多余的文字。JSON包含字段：slide_number, page_attribute, main_title, subtitle_text, color_tone, design_style, visual_presentation。'
  const userMessage = '产品名称：无线蓝牙耳机\n设计风格：暗黑精密科技\n产品参数：主动降噪，续航40小时，IPX5防水，蓝牙5.3'

  const response = await fetch(`${DASHSCOPE_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${DASHSCOPE_KEY}`
    },
    body: JSON.stringify({
      model: 'qwen-plus',
      messages: [
        { role: 'system', content: systemMessage },
        { role: 'user', content: userMessage }
      ],
      temperature: 0.8
    })
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`阿里云 API 失败: ${response.status} ${errorText}`)
  }

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content ?? ''
  log('Step1', '提示词生成成功', {
    model: data.model,
    tokens: data.usage?.total_tokens,
    contentPreview: content.slice(0, 200)
  })

  // 解析 JSON
  const cleaned = content
    .replace(/^```json\s*/gm, '')
    .replace(/^```\s*/gm, '')
    .trim()

  let promptData
  try {
    promptData = JSON.parse(cleaned)
  } catch {
    // 尝试提取第一个 JSON 对象
    const match = cleaned.match(/\{[\s\S]*\}/)
    if (match) {
      promptData = JSON.parse(match[0])
    } else {
      throw new Error('无法解析提示词 JSON')
    }
  }

  log('Step1', '提示词解析完成', promptData)
  return promptData
}

// ── Step 2: GRASI 余额查询 ──
async function checkBalance() {
  log('Step2', '查询 GRASI 余额...')

  const response = await fetch(`${GRASI_BASE}/client/openapi/getAPIKeyCredits`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GRASI_KEY}`
    },
    body: JSON.stringify({ apiKey: GRASI_KEY })
  })

  const data = await response.json()
  const credits = data.data?.credits ?? 0
  log('Step2', `当前余额: ${credits} 积分`)
  return credits
}

// ── Step 3: GRASI 提交生图 ──
async function submitImage(promptData) {
  log('Step3', '提交 nano-banana 生图任务...')

  const prompt = `根据以下要求生产跨境电商详情页主图：${JSON.stringify(promptData)}`

  const response = await fetch(`${GRASI_BASE}/v1/draw/nano-banana`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GRASI_KEY}`
    },
    body: JSON.stringify({
      model: 'nano-banana-2',
      prompt,
      aspectRatio: '1:1',
      imageSize: '1K',
      urls: [],
      webHook: '-1'
    })
  })

  const data = await response.json()

  if (data.code !== 0) {
    throw new Error(`提交失败: code=${data.code} msg=${data.msg}`)
  }

  const taskId = data.data.id
  log('Step3', `任务已提交, taskId=${taskId}`)
  return taskId
}

// ── Step 4: 轮询结果 ──
async function pollResult(taskId) {
  log('Step4', '开始轮询结果...')
  const startTime = Date.now()
  const TIMEOUT = 120000
  let attempt = 0

  while (true) {
    attempt++
    const elapsed = Date.now() - startTime

    if (elapsed > TIMEOUT) {
      throw new Error('轮询超时（2分钟）')
    }

    const response = await fetch(`${GRASI_BASE}/v1/draw/result`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GRASI_KEY}`
      },
      body: JSON.stringify({ id: taskId })
    })

    const data = await response.json()
    const status = data.data?.status
    const progress = data.data?.progress ?? 0

    log('Step4', `轮询 #${attempt}: status=${status}, progress=${progress}%`)

    if (status === 'succeeded') {
      const urls = data.data.results.map(r => r.url)
      log('Step4', `生图成功！共 ${urls.length} 张`, { urls })
      return urls
    }

    if (status === 'failed') {
      throw new Error(`生图失败: ${data.data.failure_reason || data.data.error}`)
    }

    // 等待 3 秒后重试
    await new Promise(r => setTimeout(r, 3000))
  }
}

// ── Step 5: 下载图片 ──
async function downloadImages(urls) {
  log('Step5', '开始下载图片...')

  await mkdir(OUTPUT_DIR, { recursive: true })

  for (let i = 0; i < urls.length; i++) {
    const url = urls[i]
    const filePath = join(OUTPUT_DIR, `test-${String(i + 1).padStart(3, '0')}.png`)

    const response = await fetch(url)
    if (!response.ok) {
      log('Step5', `下载失败: ${url}`, { status: response.status })
      continue
    }

    const buffer = Buffer.from(await response.arrayBuffer())
    await writeFile(filePath, buffer)
    log('Step5', `已保存: ${filePath} (${(buffer.length / 1024).toFixed(1)} KB)`)
  }
}

// ── 主流程 ──
async function main() {
  console.log('=' .repeat(60))
  console.log('  小萝卜UI 端到端 API 链路测试')
  console.log('=' .repeat(60))

  try {
    // 1. 查询余额
    const balance = await checkBalance()
    if (balance < 10) {
      console.log('⚠️  余额不足，无法生图，仅测试提示词生成')
    }

    // 2. 生成提示词
    const promptData = await generatePrompts()

    if (balance < 10) {
      console.log('\n✅ 提示词生成测试通过，余额不足跳过生图')
      return
    }

    // 3. 提交生图
    const taskId = await submitImage(promptData)

    // 4. 轮询结果
    const imageUrls = await pollResult(taskId)

    // 5. 下载图片
    await downloadImages(imageUrls)

    console.log('\n' + '=' .repeat(60))
    console.log('  ✅ 端到端测试全部通过！')
    console.log('=' .repeat(60))

  } catch (error) {
    console.error('\n❌ 测试失败:', error.message)
    process.exit(1)
  }
}

main()
