// 模型列表和切换链配置

// 图片模型切换链（按优先级排序）
export const IMAGE_MODEL_CHAIN = [
  'nano-banana-2',
  'nano-banana-2-cl',
  'nano-banana-fast',
  'nano-banana-pro',
  'sora-image',
  'gpt-image-1.5'
] as const

// 文字模型切换链
export const TEXT_MODEL_CHAIN = [
  'qwen3.6-plus',
  'qwen-plus',
  'qwen-max',
  'qwen-flash'
] as const

// 视觉模型切换链
export const VISION_MODEL_CHAIN = [
  'qwen3.6-plus',
  'qwen-plus'
] as const

// 模型→API端点映射（图片模型需要区分 nano-banana 和 gpt-image 接口）
export const MODEL_ENDPOINT_MAP: Record<string, 'nano-banana' | 'gpt-image'> = {
  'nano-banana-2': 'nano-banana',
  'nano-banana-2-cl': 'nano-banana',
  'nano-banana-2-4k-cl': 'nano-banana',
  'nano-banana-fast': 'nano-banana',
  'nano-banana': 'nano-banana',
  'nano-banana-pro': 'nano-banana',
  'nano-banana-pro-vt': 'nano-banana',
  'nano-banana-pro-cl': 'nano-banana',
  'nano-banana-pro-vip': 'nano-banana',
  'nano-banana-pro-4k-vip': 'nano-banana',
  'sora-image': 'gpt-image',
  'gpt-image-1.5': 'gpt-image'
}

// 图片比例选项
export const ASPECT_RATIOS = [
  'auto', '1:1', '16:9', '9:16', '4:3', '3:4',
  '3:2', '2:3', '5:4', '4:5', '21:9'
] as const

// 图片尺寸选项
export const IMAGE_SIZES = ['1K', '2K', '4K'] as const

// 支持的语种
export const LANGUAGES = [
  { id: 'en', name: '英语', templateFile: 'en.txt' },
  { id: 'ru', name: '俄语', templateFile: 'ru.txt' },
  { id: 'es', name: '西班牙语', templateFile: 'es.txt' }
] as const

// 10组详情页属性
export const PAGE_ATTRIBUTES = [
  { slideNumber: 1, name: '主图/首图', nameEn: 'Hero Image' },
  { slideNumber: 2, name: '核心卖点图', nameEn: 'Key Selling Points' },
  { slideNumber: 3, name: '产品展示图', nameEn: 'Product Showcase' },
  { slideNumber: 4, name: '模特/场景图', nameEn: 'Lifestyle Shot' },
  { slideNumber: 5, name: '细节特写图', nameEn: 'Detail Close-up' },
  { slideNumber: 6, name: '对比优势图', nameEn: 'Comparison' },
  { slideNumber: 7, name: '参数信息图', nameEn: 'Spec Infographic' },
  { slideNumber: 8, name: '使用场景图', nameEn: 'Usage Scenarios' },
  { slideNumber: 9, name: '信任背书图', nameEn: 'Social Proof' },
  { slideNumber: 10, name: '促销行动图', nameEn: 'Call to Action' }
] as const
