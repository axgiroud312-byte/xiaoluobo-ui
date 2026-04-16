import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { PromptGroup, DesignStyleSelection, Language, ImageSize, TitleConfig } from '@shared/types/task.types'

export const useBatchImageStore = defineStore('batchImage', () => {
  // ── 产品信息 ──
  const productImages = ref<string[]>([])         // 图片本地路径
  const productImagePreviews = ref<string[]>([])   // base64 预览
  const productNumber = ref('')
  const productName = ref('')
  const language = ref<Language>('en')
  const productParams = ref('')

  // ── 设计风格 ──
  const designStyle = ref<DesignStyleSelection>({
    category: '',
    style: null
  })
  const randomStyle = ref(false)

  // ── 图片设置 ──
  const aspectRatio = ref('1:1')
  const imageSize = ref<ImageSize>('1K')
  const runCount = ref(1)

  // ── 模型选择 ──
  const imageModel = ref('nano-banana-2')
  const textModel = ref('qwen3.6-plus')
  const visionModel = ref('qwen3.6-plus')

  // ── 标题配置 ──
  const titleConfig = ref<TitleConfig>({
    platform: '',
    region: '',
    titleCount: 5,
    titleCharLimit: 200
  })

  // ── 提示词状态 ──
  const promptGroups = ref<PromptGroup[]>([])
  const selectedGroupIds = ref<number[]>([])
  const promptGenerating = ref(false)

  // ── 预览 ──
  const generatedImages = ref<Array<{ path: string; name: string }>>([])
  const trialPreviewPath = ref<string | null>(null)

  // 表单是否有效
  const isFormValid = computed(() => {
    return productName.value.trim() !== ''
      && productNumber.value.trim() !== ''
      && designStyle.value.category !== ''
  })

  // 是否有提示词组可选
  const hasPromptGroups = computed(() => promptGroups.value.length > 0)

  // 上传产品图片
  async function selectProductImages() {
    const paths = await window.api.file.selectImages()
    if (paths.length > 0) {
      productImages.value = paths
      // 加载预览
      productImagePreviews.value = await Promise.all(
        paths.map(p => window.api.file.readImageAsBase64(p))
      )
    }
  }

  // 移除图片
  function removeImage(index: number) {
    productImages.value.splice(index, 1)
    productImagePreviews.value.splice(index, 1)
  }

  // 生成提示词
  async function generatePrompts() {
    promptGenerating.value = true
    try {
      await window.api.prompt.generate({
        productName: productName.value,
        productParams: productParams.value,
        productImages: productImages.value,
        designStyle: designStyle.value.style || designStyle.value.category,
        language: language.value,
        textModel: textModel.value,
        visionModel: visionModel.value
      })
    } finally {
      promptGenerating.value = false
    }
  }

  // 切换提示词组选择
  function toggleGroupSelection(slideNumber: number) {
    const idx = selectedGroupIds.value.indexOf(slideNumber)
    if (idx === -1) {
      selectedGroupIds.value.push(slideNumber)
    } else {
      selectedGroupIds.value.splice(idx, 1)
    }
  }

  // 全选/取消全选
  function selectAllGroups() {
    if (selectedGroupIds.value.length === promptGroups.value.length) {
      selectedGroupIds.value = []
    } else {
      selectedGroupIds.value = promptGroups.value.map(g => g.slideNumber)
    }
  }

  // 重置表单
  function resetForm() {
    productImages.value = []
    productImagePreviews.value = []
    productNumber.value = ''
    productName.value = ''
    productParams.value = ''
    promptGroups.value = []
    selectedGroupIds.value = []
    generatedImages.value = []
    trialPreviewPath.value = null
  }

  // 订阅提示词组就绪事件
  window.api.prompt.onGroupsReady((groups) => {
    promptGroups.value = groups
    // 默认全选
    selectedGroupIds.value = groups.map(g => g.slideNumber)
  })

  return {
    productImages, productImagePreviews, productNumber, productName,
    language, productParams, designStyle, randomStyle,
    aspectRatio, imageSize, runCount,
    imageModel, textModel, visionModel,
    titleConfig, promptGroups, selectedGroupIds, promptGenerating,
    generatedImages, trialPreviewPath,
    isFormValid, hasPromptGroups,
    selectProductImages, removeImage,
    generatePrompts, toggleGroupSelection, selectAllGroups,
    resetForm
  }
})
