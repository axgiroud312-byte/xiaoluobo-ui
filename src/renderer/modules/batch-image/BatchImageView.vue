<script setup lang="ts">
import { useBatchImageStore } from './store/batch-image.store'
import { useTaskStore } from '@renderer/stores/task.store'
import ProductInfoForm from './components/ProductInfoForm.vue'
import ModelSelector from './components/ModelSelector.vue'
import PromptMatrix from './components/PromptMatrix.vue'
import OutputGallery from './components/OutputGallery.vue'

const store = useBatchImageStore()
const taskStore = useTaskStore()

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
  <div class="space-y-12">
    <!-- 页面标题 + 状态 -->
    <header class="flex items-end justify-between gap-10">
      <div class="flex-1">
        <div class="flex items-center gap-6 mb-4">
          <h1 class="text-5xl font-black text-ui-heading-blue">自动化配置中心</h1>
          <!-- 执行状态徽章 -->
          <div
            v-if="taskStore.isRunning"
            class="bg-brand-gold/10 border border-brand-gold/30 text-ui-heading-blue px-5 py-2 rounded-full text-xs font-black tracking-widest flex items-center gap-3"
          >
            <span class="w-2 h-2 bg-brand-gold rounded-full animate-ping"></span>
            {{ taskStore.progressText || '正在执行任务' }}
          </div>
        </div>
        <p class="text-sm text-ui-muted-blue font-bold tracking-[0.3em] uppercase opacity-80">
          System Configuration // Protocol: XIAORADISH-UI // Authorized Personnel
        </p>
      </div>

      <!-- 实时负载卡片 -->
      <div class="w-80 app-card p-5 flex gap-5 bg-ui-header-bg/30 items-center border-l-4 border-l-brand-gold">
        <div class="flex-1">
          <p class="text-[10px] font-black text-ui-muted-blue uppercase mb-3 tracking-widest">Real-time Load</p>
          <div class="flex items-end gap-1.5 h-10">
            <div class="flex-1 bg-ui-border rounded-sm h-[30%]"></div>
            <div class="flex-1 bg-ui-border rounded-sm h-[50%]"></div>
            <div class="flex-1 bg-brand-gold/40 rounded-sm h-[80%]"></div>
            <div class="flex-1 bg-ui-border rounded-sm h-[40%]"></div>
            <div class="flex-1 bg-brand-gold rounded-sm h-[95%] shadow-[0_0_10px_rgba(255,215,0,0.4)]"></div>
            <div class="flex-1 bg-ui-border rounded-sm h-[60%]"></div>
          </div>
        </div>
        <div class="border-l border-ui-border pl-5">
          <p class="text-[10px] font-black text-ui-muted-blue uppercase mb-1 tracking-widest">Efficiency</p>
          <div class="text-2xl font-black text-ui-heading-blue">
            {{ taskStore.isRunning ? (taskStore.currentProgress?.overallPercent ?? 0) + '%' : '98.2%' }}
          </div>
          <div class="flex items-center gap-1 text-[10px] font-black text-brand-gold mt-1">
            <span class="material-symbols-outlined text-sm font-bold">trending_up</span> +2.4%
          </div>
        </div>
      </div>
    </header>

    <!-- 模型选择栏 -->
    <ModelSelector
      @create-task="handleCreateTask"
    />

    <!-- 主内容：两列布局 -->
    <div class="grid grid-cols-12 gap-10">
      <!-- 左列：产品核心信息 -->
      <div class="col-span-12 xl:col-span-4">
        <ProductInfoForm />
      </div>

      <!-- 右列：提示词矩阵 -->
      <div class="col-span-12 xl:col-span-8">
        <PromptMatrix />
      </div>
    </div>

    <!-- 试生成预览 -->
    <div
      v-if="store.trialPreviewPath"
      class="app-card p-6 border-brand-gold"
    >
      <div class="flex items-center justify-between mb-3">
        <h3 class="font-serif font-black text-lg text-ui-heading-blue">试生成预览</h3>
        <button
          class="text-ui-muted-blue hover:text-ui-heading-blue"
          @click="store.trialPreviewPath = null"
        >
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>
      <img :src="'file://' + store.trialPreviewPath" class="max-h-64 rounded-lg" alt="预览图" />
    </div>

    <!-- 操作按钮组 -->
    <div class="flex items-center gap-4">
      <button
        class="yellow-button text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        :disabled="!store.isFormValid"
        @click="store.generatePrompts"
      >
        <span class="material-symbols-outlined text-lg">auto_fix_high</span>
        {{ store.promptGenerating ? '生成中...' : '生成提示词' }}
      </button>

      <button
        v-if="store.hasPromptGroups && store.selectedGroupIds.length > 0"
        class="ghost-button text-sm"
        @click="handleTrialGenerate"
      >
        <span class="material-symbols-outlined text-lg">visibility</span>
        试生成
      </button>

      <button
        class="ghost-button text-sm disabled:opacity-50 disabled:cursor-not-allowed"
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

    <!-- 预览档案馆 -->
    <OutputGallery />
  </div>
</template>
