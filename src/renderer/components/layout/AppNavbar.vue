<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useTaskStore } from '@renderer/stores/task.store'
import AppDialog from '@renderer/components/common/AppDialog.vue'

const taskStore = useTaskStore()
const showTaskList = ref(false)

// 执行中时自动打开任务列表
watch(() => taskStore.isRunning, (running) => {
  if (running) showTaskList.value = true
})

// 胶囊主文字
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
  return '暂无任务'
})

// 胶囊状态点颜色
const capsuleDotColor = computed(() => {
  if (taskStore.isRunning) return '#C9A84C'
  if (taskStore.tasks.some(t => t.status === 'failed')) return '#EF4444'
  if (taskStore.taskCount > 0 && taskStore.pendingCount === 0) return '#22C55E'
  return '#7A85A0'
})

async function handleRunAll() {
  if (taskStore.isRunning) {
    await taskStore.pause()
  } else {
    showTaskList.value = true
    await taskStore.runAll()
  }
}

function statusLabel(status: string): string {
  return { pending: '待执行', running: '执行中', completed: '已完成', failed: '已失败', cancelled: '已取消' }[status] ?? status
}

function statusColor(status: string): string {
  return {
    pending:   'bg-amber-900/40 text-amber-400 border border-amber-700/30',
    running:   'bg-blue-900/40 text-blue-300 border border-blue-700/30',
    completed: 'bg-emerald-900/40 text-emerald-400 border border-emerald-700/30',
    failed:    'bg-red-900/40 text-red-400 border border-red-700/30',
    cancelled: 'bg-zinc-800/60 text-zinc-400 border border-zinc-700/30'
  }[status] ?? 'bg-zinc-800/60 text-zinc-400'
}
</script>

<template>
  <!-- ── 顶部导航栏 ── -->
  <header
    class="relative flex items-center px-10 shrink-0 drag-region"
    style="
      height: 72px;
      background: linear-gradient(to right, #0D1117 0%, #111520 60%, #0F1420 100%);
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    "
  >
    <!-- 顶部细金线（记忆点） -->
    <div
      class="absolute inset-x-0 top-0 h-px gold-shimmer pointer-events-none"
      style="background: linear-gradient(to right, transparent 0%, rgba(201,168,76,0.5) 30%, rgba(212,185,106,0.8) 50%, rgba(201,168,76,0.5) 70%, transparent 100%);"
    ></div>

    <div class="flex items-center justify-between w-full">

      <!-- ── 左侧：Logo + 导航 ── -->
      <div class="flex items-center gap-14 no-drag">

        <!-- Logo 组合 -->
        <div class="flex items-center gap-3">
          <!-- 图标方块 -->
          <div
            class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style="
              background: linear-gradient(135deg, #C9A84C 0%, #A87A1E 100%);
              box-shadow: 0 0 20px rgba(201,168,76,0.35), inset 0 1px 0 rgba(255,255,255,0.25);
            "
          >
            <span
              class="text-sm font-black leading-none select-none"
              style="font-family:'Cinzel',serif; color:#0A0C12; text-shadow: none;"
            >萝</span>
          </div>

          <!-- 品牌文字 -->
          <div class="flex items-baseline gap-0.5">
            <span
              class="text-lg font-black tracking-tight leading-none"
              style="
                font-family:'Cinzel',serif;
                background: linear-gradient(135deg, #D4B96A 0%, #C9A84C 50%, #B8942A 100%);
                -webkit-background-clip: text;
                -webkit-text-fill-color: transparent;
                background-clip: text;
              "
            >小萝卜</span>
            <span
              class="text-lg font-black tracking-tight leading-none"
              style="font-family:'Cinzel',serif; color:#F0EDEB; letter-spacing:0.05em;"
            >AI</span>
          </div>
        </div>

        <!-- 导航链接 -->
        <nav class="hidden md:flex gap-10 items-center">
          <button class="relative text-[11px] font-bold tracking-[0.22em] uppercase transition-colors" style="color:#C9A84C;">
            工作区
            <span class="absolute -bottom-6 left-0 w-full h-px" style="background:#C9A84C; opacity:0.8;"></span>
          </button>
          <button class="text-[11px] font-medium tracking-[0.22em] uppercase transition-colors hover:text-[#F0EDEB]" style="color:#7A85A0;">
            资源中心
          </button>
          <button class="text-[11px] font-medium tracking-[0.22em] uppercase transition-colors hover:text-[#F0EDEB]" style="color:#7A85A0;">
            数据分析
          </button>
        </nav>
      </div>

      <!-- ── 右侧：操作区 ── -->
      <div class="flex items-center gap-5 no-drag">

        <!-- 任务胶囊 -->
        <button
          class="relative hidden xl:flex items-center gap-3 px-5 py-2.5 rounded-xl cursor-pointer overflow-hidden transition-all duration-200 min-w-[220px]"
          style="
            background: rgba(255,255,255,0.04);
            border: 1px solid rgba(255,255,255,0.10);
          "
          @mouseenter="(e: MouseEvent) => (e.currentTarget as HTMLElement).style.borderColor = 'rgba(201,168,76,0.30)'"
          @mouseleave="(e: MouseEvent) => (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.10)'"
          @click="showTaskList = true"
        >
          <!-- 状态点 -->
          <span
            class="w-2 h-2 rounded-full shrink-0 transition-colors"
            :class="{ 'animate-pulse': taskStore.isRunning }"
            :style="{ backgroundColor: capsuleDotColor }"
          ></span>

          <div class="flex-1 flex items-center justify-between gap-3 min-w-0">
            <span class="text-[10px] font-black uppercase tracking-[0.18em] shrink-0" style="color:#7A85A0;">任务</span>
            <span class="text-[11px] font-medium truncate text-right" style="color:#E8ECF4;">{{ capsuleText }}</span>
          </div>

          <!-- 进度条（执行中） -->
          <div
            v-if="taskStore.isRunning && taskStore.currentProgress"
            class="absolute bottom-0 left-0 h-[2px] transition-all duration-300"
            style="background: linear-gradient(to right, #C9A84C, #D4B96A);"
            :style="{ width: `${taskStore.currentProgress.overallPercent}%` }"
          ></div>
        </button>

        <!-- 运行按钮 -->
        <button class="yellow-button" @click="handleRunAll">
          <span class="material-symbols-outlined text-lg">
            {{ taskStore.isRunning ? 'pause_circle' : 'play_circle' }}
          </span>
          <span class="tracking-tight">{{ taskStore.isRunning ? '暂停' : '运行全部' }}</span>
        </button>

        <!-- 用户头像 -->
        <div
          class="w-9 h-9 rounded-xl flex items-center justify-center overflow-hidden shrink-0"
          style="background: linear-gradient(135deg, #1C2133, #242A3A); border: 1px solid rgba(255,255,255,0.12);"
        >
          <span class="material-symbols-outlined text-base" style="color:#7A85A0;">person</span>
        </div>
      </div>
    </div>
  </header>

  <!-- ── 任务列表弹窗 ── -->
  <AppDialog :open="showTaskList" title="任务列表" width="w-full max-w-2xl" @close="showTaskList = false">
    <div v-if="taskStore.tasks.length === 0" class="text-center py-10 text-sm" style="color:#7A85A0;">
      暂无任务，去工作区「新建任务」添加
    </div>

    <div v-else class="space-y-2 max-h-[60vh] overflow-y-auto custom-scrollbar pr-1">
      <div
        v-for="task in taskStore.tasks"
        :key="task.id"
        class="flex items-start justify-between gap-3 p-3.5 rounded-xl transition-colors"
        style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08);"
      >
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-1.5">
            <span class="font-bold truncate" style="color:#F0EDEB;">{{ task.config.productNumber }}</span>
            <span :class="['text-[10px] px-2 py-0.5 rounded-full font-bold', statusColor(task.status)]">
              {{ statusLabel(task.status) }}
            </span>
          </div>
          <div class="text-[11px] space-y-0.5" style="color:#7A85A0;">
            <div>产品：{{ task.config.productName || '—' }}</div>
            <div>类目：{{ task.config.designStyle.category || '—' }}{{ task.config.designStyle.style ? ` · ${task.config.designStyle.style}` : '' }}</div>
            <div>运行 {{ task.config.runCount }} 次 × {{ task.config.selectedGroupIds?.length ?? 10 }} 组 = {{ task.config.runCount * (task.config.selectedGroupIds?.length ?? 10) }} 张</div>
            <div v-if="task.error" style="color:#EF4444;">错误：{{ task.error }}</div>
          </div>
        </div>
        <button
          v-if="task.status !== 'running'"
          class="shrink-0 transition-colors hover:opacity-80"
          style="color:#7A85A0;"
          title="删除"
          @click="taskStore.removeTask(task.id)"
        >
          <span class="material-symbols-outlined text-lg">close</span>
        </button>
      </div>
    </div>

    <!-- 执行进度 -->
    <div
      v-if="taskStore.currentProgress"
      class="mt-4 p-4 rounded-xl text-sm"
      style="background: rgba(59,130,246,0.08); border: 1px solid rgba(59,130,246,0.20);"
    >
      <div class="font-bold mb-1" style="color:#93C5FD;">{{ taskStore.currentProgress.message }}</div>
      <div class="text-[11px]" style="color:#7A85A0;">
        任务 {{ taskStore.currentProgress.outerLoop.current }}/{{ taskStore.currentProgress.outerLoop.total }}
        · 第 {{ taskStore.currentProgress.innerLoop.current }}/{{ taskStore.currentProgress.innerLoop.total }} 次
        · 整体 {{ taskStore.currentProgress.overallPercent }}%
      </div>
    </div>
  </AppDialog>
</template>
