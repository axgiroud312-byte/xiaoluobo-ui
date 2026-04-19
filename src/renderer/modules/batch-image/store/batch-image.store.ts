import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { PromptGroup, DesignStyleSelection, Language, ImageSize, TitleConfig } from '@shared/types/task.types'
import { PAGE_ATTRIBUTES } from '@shared/constants/models'
import { useUiStore } from '@renderer/stores/ui.store'

export const useBatchImageStore = defineStore('batchImage', () => {
  // ── 产品信息 ──
  const productImages = ref<string[]>([])         // 图片本地路径
  const productImagePreviews = ref<string[]>([])   // base64 预览
  const productNumber = ref('')
  const productName = ref('')
  const language = ref<Language>('en')
  const productParams = ref('')

  // ── 设计风格（支持多类目） ──
  const designStyle = ref<DesignStyleSelection>({
    category: '',
    style: null
  })
  // 多类目批量：额外选中的类目列表（不含主类目）
  const extraCategories = ref<string[]>([])
  const randomStyle = ref(false)
  const randomStyleScope = ref<'category' | 'all'>('category')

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
  // 默认预选全部10组，用户可在生成前取消不需要的
  const selectedGroupIds = ref<number[]>(PAGE_ATTRIBUTES.map(a => a.slideNumber))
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
    const ui = useUiStore()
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
    } catch (err) {
      const msg = (err as Error).message || '提示词生成失败'
      ui.error(msg)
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

  // 全选/取消全选（兼容预选和已生成两种状态）
  function selectAllGroups() {
    const allIds = hasPromptGroups.value
      ? promptGroups.value.map(g => g.slideNumber)
      : PAGE_ATTRIBUTES.map(a => a.slideNumber)
    if (selectedGroupIds.value.length === allIds.length) {
      selectedGroupIds.value = []
    } else {
      selectedGroupIds.value = [...allIds]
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
    // 恢复全部预选
    selectedGroupIds.value = PAGE_ATTRIBUTES.map(a => a.slideNumber)
    generatedImages.value = []
    trialPreviewPath.value = null
  }

  // 订阅提示词组就绪事件
  window.api.prompt.onGroupsReady((groups) => {
    promptGroups.value = groups
    // 只保留用户预选过的组（交集），未预选的自动排除
    const preSelected = new Set(selectedGroupIds.value)
    selectedGroupIds.value = groups
      .map(g => g.slideNumber)
      .filter(id => preSelected.has(id))
  })

  return {
    productImages, productImagePreviews, productNumber, productName,
    language, productParams, designStyle, extraCategories, randomStyle, randomStyleScope,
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
