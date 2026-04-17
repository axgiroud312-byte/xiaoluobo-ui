// 应用设置类型定义

export interface AppSettings {
  apiKeys: {
    grasi: string
    dashscope: string
    grasiToken?: string  // GRASI 账户 token（仅用于查账户总余额，可选）
  }
  network: {
    grasiNode: 'domestic' | 'overseas'
  }
  models: {
    image: string
    text: string
    vision: string
  }
  output: {
    basePath: string
    aspectRatio: string
    imageSize: string
  }
}

export const DEFAULT_SETTINGS: AppSettings = {
  apiKeys: {
    grasi: '',
    dashscope: '',
    grasiToken: ''
  },
  network: {
    grasiNode: 'domestic'
  },
  models: {
    image: 'nano-banana-2',
    text: 'qwen3.6-plus',
    vision: 'qwen3.6-plus'
  },
  output: {
    basePath: '',
    aspectRatio: '1:1',
    imageSize: '1K'
  }
}
