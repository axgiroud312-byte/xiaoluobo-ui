<script setup lang="ts">
import { useUiStore } from '@renderer/stores/ui.store'

const ui = useUiStore()

const iconMap: Record<string, string> = {
  success: 'check_circle',
  error: 'error',
  warning: 'warning',
  info: 'info'
}

const colorMap: Record<string, string> = {
  success: 'bg-green-50 border-green-200 text-green-800',
  error: 'bg-red-50 border-red-200 text-red-800',
  warning: 'bg-amber-50 border-amber-200 text-amber-800',
  info: 'bg-blue-50 border-blue-200 text-blue-800'
}

const iconColorMap: Record<string, string> = {
  success: 'text-green-500',
  error: 'text-red-500',
  warning: 'text-amber-500',
  info: 'text-blue-500'
}
</script>

<template>
  <Teleport to="body">
    <div class="fixed top-24 right-6 z-[9999] flex flex-col gap-2 pointer-events-none max-w-sm">
      <TransitionGroup
        enter-active-class="transition-all duration-300 ease-out"
        leave-active-class="transition-all duration-200 ease-in"
        enter-from-class="translate-x-8 opacity-0"
        leave-to-class="translate-x-8 opacity-0"
      >
        <div
          v-for="toast in ui.toasts"
          :key="toast.id"
          class="pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border shadow-card-hover text-sm"
          :class="colorMap[toast.type]"
        >
          <span class="material-symbols-outlined text-lg shrink-0 mt-0.5" :class="iconColorMap[toast.type]">
            {{ iconMap[toast.type] }}
          </span>
          <p class="flex-1 leading-relaxed">{{ toast.message }}</p>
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
