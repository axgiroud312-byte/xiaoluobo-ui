<script setup lang="ts">
import { useTaskStore } from '@renderer/stores/task.store'
import { useRouter } from 'vue-router'

const taskStore = useTaskStore()
const router = useRouter()

// 运行全部任务
async function handleRunAll() {
  if (taskStore.isRunning) {
    await taskStore.pause()
  } else {
    // TODO: 弹出费用预估确认弹窗
    await taskStore.runAll()
  }
}
</script>

<template>
  <header class="h-navbar bg-ui-header-bg border-b border-ui-border flex items-center px-6 shrink-0 drag-region">
    <!-- Logo -->
    <div class="flex items-center gap-3 no-drag">
      <div class="w-10 h-10 bg-brand-gold rounded-lg flex items-center justify-center shadow-gold">
        <span class="material-symbols-outlined text-white text-xl">diamond</span>
      </div>
      <div>
        <h1 class="font-serif font-bold text-lg text-ui-heading-blue leading-tight">小萝卜UI</h1>
        <p class="text-[10px] text-ui-muted-blue tracking-widest uppercase">Digital Workspace</p>
      </div>
    </div>

    <!-- 导航链接 -->
    <nav class="flex items-center gap-8 ml-12 no-drag">
      <button
        class="text-sm font-medium text-ui-heading-blue border-b-2 border-brand-gold pb-1"
      >
        工作区
      </button>
      <button class="text-sm text-ui-muted-blue hover:text-ui-heading-blue transition-colors">
        资源中心
      </button>
      <button class="text-sm text-ui-muted-blue hover:text-ui-heading-blue transition-colors">
        数据分析
      </button>
    </nav>

    <!-- 右侧操作区 -->
    <div class="ml-auto flex items-center gap-4 no-drag">
      <!-- 任务列表计数 -->
      <button class="flex items-center gap-2 text-sm text-ui-muted-blue hover:text-ui-heading-blue transition-colors">
        <span class="material-symbols-outlined text-lg">format_list_numbered</span>
        <span>任务列表</span>
        <span
          v-if="taskStore.taskCount > 0"
          class="bg-brand-gold text-white text-xs font-bold px-2 py-0.5 rounded-full"
        >
          {{ taskStore.taskCount }}
        </span>
      </button>

      <!-- 运行按钮 -->
      <button
        class="flex items-center gap-2 bg-brand-gold hover:bg-brand-gold-hover text-white font-bold text-sm px-5 py-2.5 rounded-lg shadow-gold transition-all"
        @click="handleRunAll"
      >
        <span class="material-symbols-outlined text-lg">
          {{ taskStore.isRunning ? 'pause' : 'play_arrow' }}
        </span>
        {{ taskStore.isRunning ? '暂停' : '运行全部' }}
      </button>

      <!-- 用户头像 -->
      <div class="w-9 h-9 rounded-full bg-ui-border flex items-center justify-center">
        <span class="material-symbols-outlined text-ui-muted-blue text-lg">person</span>
      </div>
    </div>
  </header>
</template>
