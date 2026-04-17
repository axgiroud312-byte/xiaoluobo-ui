<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useTaskStore } from '@renderer/stores/task.store'
import AppDialog from '@renderer/components/common/AppDialog.vue'

const taskStore = useTaskStore()
const showTaskList = ref(false)

// 执行中/有错误时自动打开任务列表，方便用户实时看进度
watch(() => taskStore.isRunning, (running) => {
  if (running) showTaskList.value = true
})

// 胶囊右侧主文字：优先显示实时进度；否则显示任务计数或"点击选择任务"
const capsuleText = computed(() => {
  const p = taskStore.currentProgress
  if (p && taskStore.isRunning) {
    return `${p.message}（${p.overallPercent}%）`
  }
  if (taskStore.taskCount > 0) {
    const pending = taskStore.pendingCount
    const failed = taskStore.tasks.filter(t => t.status === 'failed').length
    if (failed > 0) return `${taskStore.taskCount} 个任务 · ${failed} 失败`
    if (pending > 0) return `${taskStore.taskCount} 个任务 · ${pending} 待执行`
    return `${taskStore.taskCount} 个任务 · 全部完成`
  }
  return '点击选择任务'
})

// 胶囊小圆点颜色：运行金色、失败红色、全完成绿色、否则灰色
const capsuleDotColor = computed(() => {
  if (taskStore.isRunning) return 'bg-brand-gold'
  if (taskStore.tasks.some(t => t.status === 'failed')) return 'bg-red-500'
  if (taskStore.taskCount > 0 && taskStore.pendingCount === 0) return 'bg-green-500'
  return 'bg-ui-muted-blue'
})

async function handleRunAll() {
  if (taskStore.isRunning) {
    await taskStore.pause()
  } else {
    showTaskList.value = true  // 点"运行全部"立即打开列表
    await taskStore.runAll()
  }
}

function statusLabel(status: string): string {
  return { pending: '待执行', running: '执行中', completed: '已完成', failed: '已失败', cancelled: '已取消' }[status] ?? status
}

function statusColor(status: string): string {
  return {
    pending: 'bg-amber-100 text-amber-700',
    running: 'bg-blue-100 text-blue-700',
    completed: 'bg-green-100 text-green-700',
    failed: 'bg-red-100 text-red-700',
    cancelled: 'bg-gray-100 text-gray-600'
  }[status] ?? 'bg-gray-100 text-gray-600'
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
        <!-- 任务列表胶囊（点击查看详情，实时显示进度） -->
        <button
          class="relative hidden xl:flex flex-col items-stretch gap-1 px-6 py-2 bg-white rounded-2xl border border-ui-border hover:border-brand-gold transition-colors cursor-pointer overflow-hidden min-w-[240px]"
          @click="showTaskList = true"
        >
          <div class="flex items-center gap-3">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full" :class="[capsuleDotColor, { 'animate-pulse': taskStore.isRunning }]"></span>
              <span class="text-xs font-bold text-ui-heading-blue uppercase tracking-tighter">任务列表</span>
            </div>
            <span class="text-xs font-medium text-ui-muted-blue truncate flex-1 text-right">
              {{ capsuleText }}
            </span>
          </div>
          <!-- 底部进度条（执行中可视化） -->
          <div
            v-if="taskStore.isRunning && taskStore.currentProgress"
            class="absolute bottom-0 left-0 h-1 bg-brand-gold transition-all duration-300"
            :style="{ width: `${taskStore.currentProgress.overallPercent}%` }"
          ></div>
        </button>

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

  <!-- 任务列表弹窗 -->
  <AppDialog :open="showTaskList" title="任务列表" width="w-full max-w-2xl" @close="showTaskList = false">
    <div v-if="taskStore.tasks.length === 0" class="text-center py-8 text-sm text-ui-muted-blue">
      暂无任务，去工作区"新建任务"添加
    </div>
    <div v-else class="space-y-2 max-h-[60vh] overflow-y-auto">
      <div
        v-for="task in taskStore.tasks"
        :key="task.id"
        class="flex items-start justify-between gap-3 p-3 rounded-xl border border-ui-border hover:bg-ui-sidebar-bg/50"
      >
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-1">
            <span class="font-bold text-ui-deep-blue truncate">{{ task.config.productNumber }}</span>
            <span :class="['text-xs px-2 py-0.5 rounded-full font-bold', statusColor(task.status)]">
              {{ statusLabel(task.status) }}
            </span>
          </div>
          <div class="text-xs text-ui-muted-blue space-y-0.5">
            <div>产品：{{ task.config.productName || '—' }}</div>
            <div>类目：{{ task.config.designStyle.category || '—' }}{{ task.config.designStyle.style ? ` · ${task.config.designStyle.style}` : '' }}</div>
            <div>运行 {{ task.config.runCount }} 次 × {{ task.config.selectedGroupIds?.length ?? 10 }} 组 = {{ task.config.runCount * (task.config.selectedGroupIds?.length ?? 10) }} 张</div>
            <div v-if="task.error" class="text-red-600">错误：{{ task.error }}</div>
          </div>
        </div>
        <button
          v-if="task.status !== 'running'"
          class="shrink-0 text-ui-muted-blue hover:text-red-500"
          title="删除"
          @click="taskStore.removeTask(task.id)"
        >
          <span class="material-symbols-outlined text-lg">close</span>
        </button>
      </div>
    </div>

    <!-- 进度条（执行中显示） -->
    <div v-if="taskStore.currentProgress" class="mt-4 p-3 rounded-xl bg-blue-50 border border-blue-200 text-sm">
      <div class="font-bold text-blue-900 mb-1">{{ taskStore.currentProgress.message }}</div>
      <div class="text-xs text-blue-700">
        任务 {{ taskStore.currentProgress.outerLoop.current }}/{{ taskStore.currentProgress.outerLoop.total }}
        · 第 {{ taskStore.currentProgress.innerLoop.current }}/{{ taskStore.currentProgress.innerLoop.total }} 次
        · 整体 {{ taskStore.currentProgress.overallPercent }}%
      </div>
    </div>
  </AppDialog>
</template>
