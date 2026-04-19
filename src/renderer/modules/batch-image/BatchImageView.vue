<script setup lang="ts">
import { ref } from 'vue'
import { useBatchImageStore } from './store/batch-image.store'
import { useTaskStore } from '@renderer/stores/task.store'
import { useUiStore } from '@renderer/stores/ui.store'
import { MODEL_CREDITS, DEFAULT_CREDITS_PER_IMAGE } from '@shared/constants/models'
import ProductInfoForm from './components/ProductInfoForm.vue'
import ModelSelector from './components/ModelSelector.vue'
import PromptMatrix from './components/PromptMatrix.vue'
import OutputGallery from './components/OutputGallery.vue'
import TemplatePanel from './components/TemplatePanel.vue'
import AppDialog from '@renderer/components/common/AppDialog.vue'
import type { CostEstimate } from '@shared/types/task.types'

const store = useBatchImageStore()
const taskStore = useTaskStore()
const ui = useUiStore()

// 费用预估弹窗状态
const showCostDialog = ref(false)
const costEstimate = ref<CostEstimate | null>(null)
const costLoading = ref(false)
const creating = ref(false)

// 点击新建任务 → 先弹费用预估
// 后端 estimateCost 基于队列里已有任务算，"创建前"调用得到 0；
// 所以这里前端自己算：图片数 × 当前模型单价；余额优先查账户总池（有 token），否则查 APIKey 额度
async function handleCreateTask() {
  showCostDialog.value = true
  costLoading.value = true
  try {
    const settings = await window.api.settings.getAll()
    const taskCount = 1 + store.extraCategories.length
    const imageCount = store.selectedGroupIds.length * store.runCount * taskCount
    const unitPrice = MODEL_CREDITS[store.imageModel] ?? DEFAULT_CREDITS_PER_IMAGE
    const estimatedCredits = imageCount * unitPrice

    // 余额：有 token 优先查账户总余额，否则退回 APIKey 额度
    let balance = 0
    try {
      if (settings.apiKeys.grasiToken) {
        balance = await window.api.api.checkAccountBalance()
      } else {
        balance = await window.api.api.checkBalance('grasi')
      }
    } catch {
      balance = 0
    }

    costEstimate.value = {
      estimatedCredits,
      currentBalance: balance,
      sufficient: balance >= estimatedCredits,
      breakdown: []
    }
  } catch {
    costEstimate.value = null
  } finally {
    costLoading.value = false
  }
}

// 构建单个任务的公共配置
// JSON 深克隆剥离 Pinia reactive Proxy，否则 Electron IPC structuredClone 会失败
function buildTaskConfig(category: string, style: string | null) {
  return JSON.parse(JSON.stringify({
    productImages: store.productImages,
    productNumber: store.productNumber,
    productName: store.productName,
    language: store.language,
    designStyle: { category, style },
    productParams: store.productParams,
    runCount: store.runCount,
    aspectRatio: store.aspectRatio,
    imageSize: store.imageSize,
    randomStyle: store.randomStyle,
    randomStyleScope: store.randomStyleScope,
    imageModel: store.imageModel,
    textModel: store.textModel,
    visionModel: store.visionModel,
    titleConfig: store.titleConfig,
    selectedGroupIds: store.selectedGroupIds
  }))
}

// 确认创建：为每个选中的类目创建独立任务
async function confirmCreateTask() {
  creating.value = true
  try {
    // 主类目
    await taskStore.createTask(buildTaskConfig(
      store.designStyle.category,
      store.designStyle.style
    ))

    // 额外类目（多类目批量）
    for (const cat of store.extraCategories) {
      await taskStore.createTask(buildTaskConfig(cat, null))
    }

    showCostDialog.value = false
  } finally {
    creating.value = false
  }
}

async function handleTrialGenerate() {
  if (store.selectedGroupIds.length === 0) return
  const firstGroup = store.promptGroups.find(
    g => g.slideNumber === store.selectedGroupIds[0]
  )
  if (!firstGroup) return

  try {
    const path = await window.api.task.trialGenerate(JSON.parse(JSON.stringify({
      promptGroup: firstGroup,
      imageModel: store.imageModel,
      aspectRatio: store.aspectRatio,
      imageSize: store.imageSize,
      referenceImages: store.productImages
    })))
    store.trialPreviewPath = path
  } catch (err) {
    ui.error((err as Error).message || '试生成失败')
  }
}
</script>

<template>
  <div class="space-y-12">
    <!-- 页面标题 + 状态 -->
    <header class="flex items-end justify-between gap-10">
      <div class="flex-1">
        <div class="flex items-center gap-6 mb-4">
          <h1 class="text-5xl font-black text-ui-heading-blue">自动化配置中心</h1>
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
    <ModelSelector />

    <!-- 主内容：两列布局。左侧表单较长；右侧矩阵较短，下方补上预览档案馆避免空白 -->
    <div class="grid grid-cols-12 gap-10">
      <div class="col-span-12 xl:col-span-4">
        <ProductInfoForm />
      </div>
      <div class="col-span-12 xl:col-span-8 space-y-10">
        <PromptMatrix />
        <OutputGallery />
      </div>
    </div>

    <!-- 试生成预览 -->
    <div v-if="store.trialPreviewPath" class="app-card p-6 border-brand-gold">
      <div class="flex items-center justify-between mb-3">
        <h3 class="font-serif font-black text-lg text-ui-heading-blue">试生成预览</h3>
        <button class="text-ui-muted-blue hover:text-ui-heading-blue" @click="store.trialPreviewPath = null">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>
      <img :src="'safe-file://' + encodeURI(store.trialPreviewPath)" class="max-h-64 rounded-lg" alt="预览图" />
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

    <!-- 配置模板管理 -->
    <TemplatePanel />

    <!-- ═══ 费用预估弹窗 ═══ -->
    <AppDialog :open="showCostDialog" title="费用预估" @close="showCostDialog = false">
      <!-- 加载中 -->
      <div v-if="costLoading" class="flex items-center justify-center py-8">
        <span class="material-symbols-outlined text-2xl text-brand-gold animate-spin">progress_activity</span>
      </div>

      <template v-else>
        <!-- 有预估数据 -->
        <div v-if="costEstimate" class="space-y-4 mb-6">
          <div class="bg-ui-sidebar-bg rounded-xl p-4 space-y-3">
            <div class="flex justify-between text-sm">
              <span class="text-ui-muted-blue">选中提示词组</span>
              <span class="font-bold text-ui-deep-blue">{{ store.selectedGroupIds.length }} 组</span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-ui-muted-blue">循环次数</span>
              <span class="font-bold text-ui-deep-blue">{{ store.runCount }} 次</span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-ui-muted-blue">预计生成图片</span>
              <span class="font-bold text-ui-deep-blue">{{ store.selectedGroupIds.length * store.runCount * (1 + store.extraCategories.length) }} 张</span>
            </div>
            <div class="border-t border-ui-border pt-3 flex justify-between text-sm">
              <span class="text-ui-muted-blue">预估消耗</span>
              <span class="font-black text-ui-heading-blue">{{ costEstimate.estimatedCredits }} 积分</span>
            </div>
          </div>

          <div class="flex justify-between items-center text-sm">
            <span class="text-ui-muted-blue">当前余额</span>
            <span
              class="font-black text-lg"
              :style="costEstimate.sufficient ? 'color:#86EFAC' : 'color:#FCA5A5'"
            >
              {{ costEstimate.currentBalance }} 积分
            </span>
          </div>

          <div
            v-if="!costEstimate.sufficient"
            class="px-4 py-3 rounded-xl text-sm flex items-center gap-2"
            style="background:rgba(239,68,68,0.10); border:1px solid rgba(239,68,68,0.25); color:#FCA5A5;"
          >
            <span class="material-symbols-outlined text-lg">warning</span>
            余额不足，请充值后重试
          </div>
        </div>

        <!-- 无法获取预估（密钥未配等） -->
        <div v-else class="mb-6">
          <div
            class="px-4 py-3 rounded-xl text-sm flex items-center gap-2"
            style="background:rgba(245,158,11,0.10); border:1px solid rgba(245,158,11,0.25); color:#FCD34D;"
          >
            <span class="material-symbols-outlined text-lg">info</span>
            无法查询余额，任务仍可创建
          </div>
          <p class="text-xs text-ui-muted-blue mt-3">
            将生成 {{ store.selectedGroupIds.length * store.runCount * (1 + store.extraCategories.length) }} 张图片（{{ store.selectedGroupIds.length }} 组 × {{ store.runCount }} 次循环）
          </p>
        </div>

        <!-- 按钮组 -->
        <div class="flex gap-3">
          <button class="flex-1 ghost-button" @click="showCostDialog = false">取消</button>
          <button
            class="flex-1 yellow-button"
            :disabled="(costEstimate && !costEstimate.sufficient) || creating"
            @click="confirmCreateTask"
          >
            <span v-if="creating" class="material-symbols-outlined text-lg animate-spin">progress_activity</span>
            {{ creating ? '创建中...' : '确认创建' }}
          </button>
        </div>
      </template>
    </AppDialog>
  </div>
</template>
