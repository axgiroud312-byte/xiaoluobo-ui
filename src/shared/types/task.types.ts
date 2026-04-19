// 任务相关类型定义

export type TaskStatus = 'pending' | 'running' | 'completed' | 'failed' | 'paused' | 'cancelled'

export type Language = 'en' | 'ru' | 'es'

export type ImageSize = '1K' | '2K' | '4K'

export interface DesignStyleSelection {
  category: string         // 产品类目，如 '消费电子'
  style: string | null     // 手动选择的风格名（randomStyle=false时）
}

export interface TitleConfig {
  platform: string         // 电商平台
  region: string           // 受众地区
  titleCount: number       // 生成标题数量
  titleCharLimit: number   // 单条标题字符数上限
}

// 创建任务时的完整配置
export interface TaskConfig {
  productImages: string[]          // 产品图片本地路径
  productNumber: string            // 货号
  productName: string              // 产品名称
  language: Language               // 目标语种
  designStyle: DesignStyleSelection
  productParams: string            // 详细参数（自由文本）
  runCount: number                 // 运行次数（内层循环）
  aspectRatio: string              // 图片比例
  imageSize: ImageSize
  randomStyle: boolean             // 是否随机设计风格
  randomStyleScope: 'category' | 'all'  // 随机范围：当前类目 or 全部类目
  imageModel: string               // 图片模型
  textModel: string                // 文字模型
  visionModel: string              // 视觉模型
  titleConfig: TitleConfig
  selectedGroupIds?: number[]      // 用户选择的提示词组编号（运行后填入）
}

// 任务运行时信息
export interface TaskInfo {
  id: string
  config: TaskConfig
  status: TaskStatus
  createdAt: number
  startedAt?: number
  completedAt?: number
  error?: string
  outputPath?: string
}

// 任务进度事件
export interface TaskProgress {
  taskId: string
  phase: 'prompt-generation' | 'user-selection' | 'image-generation'
       | 'title-generation' | 'downloading' | 'saving'
  outerLoop: { current: number; total: number }
  innerLoop: { current: number; total: number }
  currentGroup: { current: number; total: number }
  overallPercent: number
  message: string
}

// 任务完成结果
export interface TaskResult {
  taskId: string
  outputPath: string
  imageCount: number
  titles: string[]
  duration: number
}

// 任务错误
export interface TaskError {
  taskId: string
  phase: string
  message: string
  model?: string
  retryable: boolean
  continues?: boolean
}

// 模型切换通知
export interface ModelSwitchInfo {
  type: 'image' | 'text' | 'vision'
  fromModel: string
  toModel: string
  reason: string
  consecutiveFailures: number
}

// 检查点（中断恢复）
export interface Checkpoint {
  taskId: string
  outerIndex: number
  innerIndex: number
  groupIndex: number
  imageSequence: number
  promptGroups?: PromptGroup[]
  savedAt: number
}

// 费用预估
export interface CostEstimate {
  estimatedCredits: number
  currentBalance: number
  sufficient: boolean
  breakdown: Array<{
    taskId: string
    productNumber: string
    imageCount: number
    credits: number
  }>
}

// 任务配置模板
export interface TaskTemplate {
  id: string
  name: string
  createdAt: number
  config: Partial<TaskConfig>
}

// 自定义提示词模板（用户创建，存入 ConfigStore）
export interface CustomPromptTemplate {
  id: string
  name: string
  content: string
  createdAt: number
  updatedAt: number
}

// 系统内置提示词模板描述符（元数据，内容按需从文件加载）
export interface SystemPromptTemplate {
  id: 'en' | 'ru' | 'es' | 'title'
  name: string
  description: string
}

// UI 统一展示用的模板条目
export interface PromptTemplateItem {
  id: string
  name: string
  type: 'system' | 'custom'
  description?: string
  createdAt?: number
  updatedAt?: number
}

// 试生成参数
export interface TrialGenerateParams {
  promptGroup: PromptGroup
  imageModel: string
  aspectRatio: string
  imageSize: string
  referenceImages: string[]
}

// 提示词组
export interface PromptGroup {
  slideNumber: number
  pageAttribute: string
  mainTitle: string
  subtitleText: string
  colorTone: string
  textAttributes: {
    headlineFont: string
    bodyFont: string
    headlineSize: string
    textColor: string
    textAlignment: string
  }
  designStyle: string
  visualPresentation: string
}

// 提示词生成参数
export interface PromptGenerateParams {
  productName: string
  productParams: string
  productImages: string[]
  designStyle: string
  language: Language
  textModel: string
  visionModel: string
}
