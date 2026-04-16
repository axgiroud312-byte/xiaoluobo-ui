<script setup lang="ts">
import { useBatchImageStore } from './store/batch-image.store'
import { useTaskStore } from '@renderer/stores/task.store'
import ProductInfoForm from './components/ProductInfoForm.vue'
import ModelSelector from './components/ModelSelector.vue'
import PromptMatrix from './components/PromptMatrix.vue'
import OutputGallery from './components/OutputGallery.vue'

const store = useBatchImageStore()
const taskStore = useTaskStore()

// 新建任务
async function handleCreateTask() {
  await taskStore.createTask({
    productImages: store.productImages,
    productNumber: store.productNumber,
    productName: store.productName,
    language: store.language,
    designStyle: store.designStyle,
    productParams: store.productParams,
    runCount: store.runCount,
    aspectRatio: store.aspectRatio,
    imageSize: store.imageSize,
    randomStyle: store.randomStyle,
    imageModel: store.imageModel,
    textModel: store.textModel,
    visionModel: store.visionModel,
    titleConfig: store.titleConfig,
    selectedGroupIds: store.selectedGroupIds
  })
}

// 试生成
async function handleTrialGenerate() {
  if (store.selectedGroupIds.length === 0) return
  const firstGroup = store.promptGroups.find(
    g => g.slideNumber === store.selectedGroupIds[0]
  )
  if (!firstGroup) return

  const path = await window.api.task.trialGenerate({
    promptGroup: firstGroup,
    imageModel: store.imageModel,
    aspectRatio: store.aspectRatio,
    imageSize: store.imageSize,
    referenceImages: store.productImages
  })
  store.trialPreviewPath = path
}
</script>

<template>
  <div class="space-y-6">
    <!-- 页面标题 + 状态 -->
    <div class="flex items-end justify-between">
      <div>
        <h1 class="font-serif text-3xl font-bold text-ui-deep-blue">自动化配置中心</h1>
        <p class="text-xs text-ui-muted-blue tracking-widest uppercase mt-1">
          System Configuration // Protocol: XIAORADISH-UI // Authorized Personnel
        </p>
      </div>

      <!-- 当前执行状态 -->
      <div v-if="taskStore.isRunning" class="text-right">
        <p class="text-sm text-ui-muted-blue">{{ taskStore.progressText }}</p>
        <div class="w-48 h-1.5 bg-gray-100 rounded-full mt-1 overflow-hidden">
          <div
            class="h-full bg-brand-gold rounded-full transition-all duration-300"
            :style="{ width: (taskStore.currentProgress?.overallPercent ?? 0) + '%' }"
          ></div>
        </div>
      </div>
    </div>

    <!-- 模型选择栏 -->
    <ModelSelector />

    <!-- 主内容：两列布局 -->
    <div class="grid grid-cols-12 gap-6">
      <!-- 左列：产品核心信息 -->
      <div class="col-span-4">
        <ProductInfoForm />
      </div>

      <!-- 右列：提示词矩阵 -->
      <div class="col-span-8">
        <PromptMatrix />

        <!-- 操作按钮组 -->
        <div class="flex items-center gap-3 mt-4">
          <button
            class="flex items-center gap-2 bg-brand-gold hover:bg-brand-gold-hover text-white font-bold text-sm px-5 py-2.5 rounded-lg shadow-gold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            :disabled="!store.isFormValid"
            @click="store.generatePrompts"
          >
            <span class="material-symbols-outlined text-lg">auto_fix_high</span>
            {{ store.promptGenerating ? '生成中...' : '生成提示词' }}
          </button>

          <button
            v-if="store.hasPromptGroups && store.selectedGroupIds.length > 0"
            class="flex items-center gap-2 border border-ui-border text-ui-heading-blue text-sm px-4 py-2.5 rounded-lg hover:border-brand-gold hover:shadow-card transition-all"
            @click="handleTrialGenerate"
          >
            <span class="material-symbols-outlined text-lg">visibility</span>
            试生成
          </button>

          <button
            class="flex items-center gap-2 border border-ui-border text-ui-heading-blue text-sm px-4 py-2.5 rounded-lg hover:border-brand-gold hover:shadow-card transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            :disabled="!store.isFormValid || store.selectedGroupIds.length === 0"
            @click="handleCreateTask"
          >
            <span class="material-symbols-outlined text-lg">add_task</span>
            新建任务
          </button>

          <button
            class="flex items-center gap-2 text-sm text-ui-muted-blue hover:text-ui-heading-blue transition-colors ml-auto"
            @click="store.resetForm"
          >
            <span class="material-symbols-outlined text-lg">refresh</span>
            重置
          </button>
        </div>
      </div>
    </div>

    <!-- 试生成预览 -->
    <div
      v-if="store.trialPreviewPath"
      class="border border-brand-gold rounded-xl p-4 bg-brand-gold-light"
    >
      <div class="flex items-center justify-between mb-3">
        <h3 class="font-serif font-semibold text-ui-heading-blue">试生成预览</h3>
        <button
          class="text-ui-muted-blue hover:text-ui-heading-blue"
          @click="store.trialPreviewPath = null"
        >
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>
      <img :src="'file://' + store.trialPreviewPath" class="max-h-64 rounded-lg" alt="预览图" />
    </div>

    <!-- 预览档案馆 -->
    <OutputGallery />
  </div>
</template>
