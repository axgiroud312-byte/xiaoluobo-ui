import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Toast {
  id: number
  type: 'success' | 'error' | 'warning' | 'info'
  message: string
  duration: number
}

let toastId = 0

export const useUiStore = defineStore('ui', () => {
  const sidebarExpanded = ref(true)
  const activeModuleId = ref('batch-image')

  // Toast 通知队列
  const toasts = ref<Toast[]>([])

  function toggleSidebar() {
    sidebarExpanded.value = !sidebarExpanded.value
  }

  function setActiveModule(id: string) {
    activeModuleId.value = id
  }

  // 添加 Toast 通知
  function addToast(type: Toast['type'], message: string, duration = 4000) {
    const id = ++toastId
    toasts.value.push({ id, type, message, duration })
    if (duration > 0) {
      setTimeout(() => removeToast(id), duration)
    }
  }

  function removeToast(id: number) {
    const idx = toasts.value.findIndex(t => t.id === id)
    if (idx !== -1) toasts.value.splice(idx, 1)
  }

  // 快捷方法
  function success(msg: string) { addToast('success', msg) }
  function error(msg: string) { addToast('error', msg, 6000) }
  function warning(msg: string) { addToast('warning', msg, 5000) }
  function info(msg: string) { addToast('info', msg) }

  return {
    sidebarExpanded, activeModuleId, toasts,
    toggleSidebar, setActiveModule,
    addToast, removeToast,
    success, error, warning, info
  }
})
