<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useBatchImageStore } from '../store/batch-image.store'
import { useUiStore } from '@renderer/stores/ui.store'
import type { TaskTemplate } from '@shared/types/task.types'

const store = useBatchImageStore()
const ui = useUiStore()

const templates = ref<TaskTemplate[]>([])
const expanded = ref(false)
const saveName = ref('')
const saving = ref(false)

// 加载模板列表
async function loadTemplates() {
  templates.value = await window.api.template.list()
}

onMounted(loadTemplates)

// 保存当前配置为模板
async function saveTemplate() {
  const name = saveName.value.trim()
  if (!name) {
    ui.warning('请输入模板名称')
    return
  }
  saving.value = true
  try {
    await window.api.template.save(name, {
      productName: store.productName,
      productNumber: store.productNumber,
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
      titleConfig: store.titleConfig
    })
    saveName.value = ''
    await loadTemplates()
    ui.success(`模板「${name}」已保存`)
  } catch (err) {
    ui.error((err as Error).message || '保存失败')
  } finally {
    saving.value = false
  }
}

// 加载模板到表单
async function loadTemplate(tpl: TaskTemplate) {
  const config = await window.api.template.load(tpl.id)
  if (!config) return

  if (config.productName) store.productName = config.productName
  if (config.productNumber) store.productNumber = config.productNumber
  if (config.language) store.language = config.language
  if (config.designStyle) store.designStyle = config.designStyle
  if (config.productParams) store.productParams = config.productParams
  if (config.runCount) store.runCount = config.runCount
  if (config.aspectRatio) store.aspectRatio = config.aspectRatio
  if (config.imageSize) store.imageSize = config.imageSize
  if (config.randomStyle !== undefined) store.randomStyle = config.randomStyle
  if (config.imageModel) store.imageModel = config.imageModel
  if (config.textModel) store.textModel = config.textModel
  if (config.visionModel) store.visionModel = config.visionModel
  if (config.titleConfig) store.titleConfig = config.titleConfig

  ui.success(`已加载模板「${tpl.name}」`)
}

// 删除模板
async function deleteTemplate(tpl: TaskTemplate) {
  try {
    await window.api.template.delete(tpl.id)
    await loadTemplates()
    ui.info(`模板「${tpl.name}」已删除`)
  } catch (err) {
    ui.error((err as Error).message || '删除失败')
  }
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
</script>

<template>
  <section class="app-card overflow-hidden">
    <!-- 折叠标题 -->
    <button
      class="w-full flex items-center justify-between px-8 py-5 hover:bg-ui-hover-bg transition-colors"
      @click="expanded = !expanded"
    >
      <div class="flex items-center gap-4">
        <div class="w-10 h-10 bg-ui-sidebar-bg rounded-lg flex items-center justify-center text-brand-gold border border-ui-border">
          <span class="material-symbols-outlined text-xl">bookmark</span>
        </div>
        <div class="text-left">
          <h3 class="text-sm font-black text-ui-heading-blue">配置模板</h3>
          <p class="text-[10px] text-ui-muted-blue uppercase tracking-widest">{{ templates.length }} 个已保存</p>
        </div>
      </div>
      <span
        class="material-symbols-outlined text-ui-muted-blue transition-transform"
        :class="{ 'rotate-180': expanded }"
      >expand_more</span>
    </button>

    <!-- 展开内容 -->
    <div v-show="expanded" class="px-8 pb-6 border-t border-ui-border">
      <!-- 保存新模板 -->
      <div class="flex gap-3 mt-5">
        <input
          v-model="saveName"
          type="text"
          placeholder="输入模板名称..."
          class="flex-1 rounded-lg px-4 py-2.5 text-sm outline-none"
          style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
          @keyup.enter="saveTemplate"
        />
        <button
          class="yellow-button text-sm px-5"
          :disabled="!saveName.trim() || saving"
          @click="saveTemplate"
        >
          <span class="material-symbols-outlined text-lg">save</span>
          {{ saving ? '保存中...' : '保存当前配置' }}
        </button>
      </div>

      <!-- 模板列表 -->
      <div v-if="templates.length > 0" class="mt-5 space-y-2">
        <div
          v-for="tpl in templates"
          :key="tpl.id"
          class="flex items-center gap-4 p-3 rounded-xl border border-ui-border hover:border-brand-gold/50 transition-all group"
        >
          <span class="material-symbols-outlined text-brand-gold text-lg">description</span>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-bold text-ui-deep-blue truncate">{{ tpl.name }}</p>
            <p class="text-[10px] text-ui-muted-blue">{{ formatDate(tpl.createdAt) }}</p>
          </div>
          <button
            class="ghost-button text-xs px-3 py-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
            @click="loadTemplate(tpl)"
          >
            加载
          </button>
          <button
            class="text-ui-muted-blue hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
            @click="deleteTemplate(tpl)"
          >
            <span class="material-symbols-outlined text-lg">delete_outline</span>
          </button>
        </div>
      </div>

      <p v-else class="text-sm text-ui-muted-blue mt-5 text-center py-4">
        暂无保存的模板，填写配置后点击上方保存
      </p>
    </div>
  </section>
</template>
