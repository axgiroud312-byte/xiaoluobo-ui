import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  // 侧边栏是否展开
  const sidebarExpanded = ref(true)

  // 当前活跃模块 ID
  const activeModuleId = ref('batch-image')

  function toggleSidebar() {
    sidebarExpanded.value = !sidebarExpanded.value
  }

  function setActiveModule(id: string) {
    activeModuleId.value = id
  }

  return {
    sidebarExpanded,
    activeModuleId,
    toggleSidebar,
    setActiveModule
  }
})
