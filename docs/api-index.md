# 外部 API 索引

---

## GRASI 图片生成 API

**国内节点**：`https://grsai.dakka.com.cn`
**海外节点**：`https://grsaiapi.com`

运行时通过 `GrasiService.updateNode()` 切换，Settings 页面可配置。

### 提交 nano-banana 生图任务

```
POST /v1/draw/nano-banana
```

```typescript
// 请求体
{
  model: string        // 'nano-banana-2' | 'nano-banana-2-cl' | 'nano-banana-fast' | ...
  prompt: string       // 视觉描述（visualPresentation 开头）
  aspectRatio: string  // '3:4' | '1:1' | '16:9' 等
  imageSize: string    // '1K' | '2K' | '4K'
  urls?: string[]      // 参考图（base64 data URI 或公网 URL）
  webHook: '-1'        // 固定值，获取 taskId 而非 webhook 回调
}

// 响应体
{
  code: 200,
  data: { taskId: string }
}
```

### 提交 GPT Image 生图任务

```
POST /v1/draw/completions
```

```typescript
{
  model: string        // 'sora-image' | 'gpt-image-1.5'
  prompt: string
  size?: string        // '1024x1024' 等
  n?: number           // 生成数量
  urls?: string[]
}
```

### 轮询生图结果

```
POST /v1/draw/result
```

```typescript
// 请求体
{ taskId: string }

// 响应体（进行中）
{ code: 200, data: { status: 'processing' } }

// 响应体（完成）
{
  code: 200,
  data: {
    status: 'succeeded',
    output: [{ url: string }]   // 图片 URL，有效期约 2 小时
  }
}
```

**轮询策略**（GrasiService.pollResult）：
- 前 60s：每 3s 轮询一次
- 60s 后：每 10s 轮询一次（降低频率）
- 默认 120s 超时（可通过 options.timeoutMs 覆盖）

### 查询 APIKey 额度

```
POST /client/openapi/getAPIKeyCredits
Authorization: Bearer {apiKey}
```

```typescript
// 响应：剩余积分数（number）
```

### 查询账户总积分

```
POST /client/openapi/getCredits
Authorization: Bearer {token}   // 注意：需要账户 token，非 APIKey
```

```typescript
// 响应：账户总积分（number）
```

---

## 阿里云 DashScope API

**Base URL**：`https://dashscope.aliyuncs.com/compatible-mode/v1`

兼容 OpenAI Chat Completions 格式。

### 文字模型调用

```
POST /chat/completions
Authorization: Bearer {dashscopeApiKey}
```

```typescript
// 请求体
{
  model: string,       // 'qwen3.6-plus' | 'qwen-plus' 等
  messages: [
    { role: 'system', content: string },   // systemMessage（语言模板）
    { role: 'user',   content: string }    // 产品参数
  ],
  temperature: 0.6,
  stream: false,
  extra_body: { enable_thinking: false }   // qwen3.x 必传！
}

// 响应体
{
  choices: [{ message: { content: string } }],
  model: string
}
```

### 视觉模型调用

```
POST /chat/completions
```

```typescript
// 请求体（content 为数组）
{
  model: string,
  messages: [{
    role: 'user',
    content: [
      { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,...' } },
      { type: 'text', text: '产品分析提示词' }
    ]
  }],
  temperature: 0.6,
  extra_body: { enable_thinking: false }
}
```

---

## 图片模型积分消耗

| 模型 | 积分/张 |
|------|---------|
| sora-image | 400 |
| gpt-image-1.5 | 400 |
| nano-banana-fast | 440 |
| nano-banana-2 | 1200 |
| nano-banana-2-cl | 1600 |
| nano-banana-2-4k-cl | 3000 |
| nano-banana-pro | 1800 |
| nano-banana-pro-cl | 6000 |
| nano-banana-pro-vip | 10000 |

积分常量定义在 `src/shared/constants/models.ts` 的 `MODEL_CREDITS`。

---

## ApiError 结构

所有 API 调用失败时抛出 `ApiError`：

```typescript
class ApiError extends Error {
  code: string | number    // HTTP 状态码或业务错误码
  message: string
  retryable: boolean       // false = 不应重试（如鉴权失败、余额不足）
}
```

`RetryManager` 根据 `retryable` 决定是否继续重试或切换模型。
