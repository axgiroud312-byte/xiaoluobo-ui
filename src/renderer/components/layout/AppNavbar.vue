<script setup lang="ts">
import { useTaskStore } from '@renderer/stores/task.store'

const taskStore = useTaskStore()

async function handleRunAll() {
  if (taskStore.isRunning) {
    await taskStore.pause()
  } else {
    await taskStore.runAll()
  }
}
</script>

<template>
  <header class="h-20 bg-ui-header-bg/95 backdrop-blur-xl border-b border-ui-border flex items-center px-10 shrink-0 drag-region">
    <div class="flex items-center justify-between w-full">
      <!-- 左侧：Logo + 导航 -->
      <div class="flex items-center gap-16 no-drag">
        <!-- Logo -->
        <div class="flex items-center gap-4">
          <div class="w-10 h-10 bg-brand-gold rounded-lg flex items-center justify-center shadow-md">
            <span class="material-symbols-outlined text-ui-deep-blue font-bold">diamond</span>
          </div>
          <span class="text-2xl font-black text-ui-heading-blue font-display">小萝卜UI</span>
        </div>

        <!-- 导航链接 -->
        <nav class="hidden md:flex gap-10 items-center">
          <button
            class="text-sm font-bold text-ui-heading-blue tracking-widest uppercase relative after:content-[''] after:absolute after:-bottom-7 after:left-0 after:w-full after:h-[2px] after:bg-brand-gold"
          >
            工作区
          </button>
          <button class="text-sm font-medium text-ui-muted-blue hover:text-ui-heading-blue transition-colors tracking-widest uppercase">
            资源中心
          </button>
          <button class="text-sm font-medium text-ui-muted-blue hover:text-ui-heading-blue transition-colors tracking-widest uppercase">
            数据分析
          </button>
        </nav>
      </div>

      <!-- 右侧操作区 -->
      <div class="flex items-center gap-8 no-drag">
        <!-- 任务列表胶囊 -->
        <div class="hidden xl:flex items-center gap-6 px-6 py-2 bg-white rounded-full border border-ui-border">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-brand-gold" :class="{ 'animate-pulse': taskStore.isRunning }"></span>
            <span class="text-xs font-bold text-ui-heading-blue uppercase tracking-tighter">任务列表</span>
          </div>
          <span class="text-xs font-medium text-ui-muted-blue">
            {{ taskStore.taskCount > 0 ? `${taskStore.taskCount} 个任务` : '点击选择任务' }}
          </span>
        </div>

        <!-- 运行按钮 -->
        <button class="yellow-button" @click="handleRunAll">
          <span class="material-symbols-outlined text-xl">
            {{ taskStore.isRunning ? 'pause_circle' : 'play_circle' }}
          </span>
          <span class="tracking-tight">{{ taskStore.isRunning ? '暂停执行' : '运行全部任务' }}</span>
        </button>

        <!-- 用户头像 -->
        <div class="w-10 h-10 rounded-lg border border-ui-border p-0.5 overflow-hidden bg-white">
          <div class="w-full h-full rounded bg-ui-sidebar-bg flex items-center justify-center">
            <span class="material-symbols-outlined text-ui-muted-blue text-lg">person</span>
          </div>
        </div>
      </div>
    </div>
  </header>
</template>
