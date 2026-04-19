<script setup lang="ts">
import { useUiStore } from '@renderer/stores/ui.store'

const ui = useUiStore()

const iconMap: Record<string, string> = {
  success: 'check_circle',
  error:   'error',
  warning: 'warning',
  info:    'info'
}

// 深色主题 Toast 颜色
const colorMap: Record<string, { bg: string; border: string; text: string; icon: string }> = {
  success: { bg: 'rgba(16,185,129,0.10)', border: 'rgba(16,185,129,0.25)', text: '#86EFAC', icon: '#22C55E' },
  error:   { bg: 'rgba(239,68,68,0.10)',  border: 'rgba(239,68,68,0.25)',  text: '#FCA5A5', icon: '#EF4444' },
  warning: { bg: 'rgba(245,158,11,0.10)', border: 'rgba(245,158,11,0.25)', text: '#FCD34D', icon: '#F59E0B' },
  info:    { bg: 'rgba(59,130,246,0.10)', border: 'rgba(59,130,246,0.25)', text: '#93C5FD', icon: '#3B82F6' },
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed top-20 right-6 z-[9999] flex flex-col gap-2 pointer-events-none max-w-sm">
      <TransitionGroup
        enter-active-class="transition-all duration-300 ease-out"
        leave-active-class="transition-all duration-200 ease-in"
        enter-from-class="translate-x-8 opacity-0"
        leave-to-class="translate-x-8 opacity-0"
      >
        <div
          v-for="toast in ui.toasts"
          :key="toast.id"
          class="pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl text-sm backdrop-blur-sm"
          :style="{
            background: colorMap[toast.type]?.bg,
            border: `1px solid ${colorMap[toast.type]?.border}`,
            color: colorMap[toast.type]?.text,
            boxShadow: '0 8px 32px rgba(0,0,0,0.50)',
          }"
        >
          <span
            class="material-symbols-outlined text-lg shrink-0 mt-0.5"
            :style="{ color: colorMap[toast.type]?.icon }"
          >{{ iconMap[toast.type] }}</span>

          <p class="flex-1 leading-relaxed font-medium">{{ toast.message }}</p>

          <button
            class="shrink-0 opacity-50 hover:opacity-100 transition-opacity"
            @click="ui.removeToast(toast.id)"
          >
            <span class="material-symbols-outlined text-base">close</span>
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
