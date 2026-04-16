<script setup lang="ts">
import { useRouter, useRoute } from 'vue-router'
import { modules } from '@shared/constants/modules.config'

const router = useRouter()
const route = useRoute()

// 主模块列表（不含设置）和设置模块分开展示
const mainModules = [...modules].filter(m => m.id !== 'settings').sort((a, b) => a.order - b.order)
const settingsModule = modules.find(m => m.id === 'settings')

function navigateTo(mod: typeof modules[number]) {
  router.push(mod.route)
}

function isActive(mod: typeof modules[number]): boolean {
  return route.path === mod.route || (route.path === '/' && mod.order === 1)
}
</script>

<template>
  <aside class="w-sidebar bg-ui-sidebar-bg border-r border-ui-border flex flex-col shrink-0 overflow-hidden">
    <!-- 菜单标题 -->
    <div class="px-6 pt-6 pb-4">
      <p class="text-[10px] text-ui-muted-blue tracking-[0.2em] uppercase font-medium">Essential Protocols</p>
    </div>

    <!-- 模块菜单 -->
    <nav class="flex-1 px-3 space-y-1 overflow-y-auto">
      <button
        v-for="mod in mainModules"
        :key="mod.id"
        class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200"
        :class="[
          isActive(mod)
            ? 'bg-white border border-brand-gold shadow-card text-ui-heading-blue font-medium'
            : 'text-ui-muted-blue hover:bg-white hover:shadow-card border border-transparent'
        ]"
        @click="navigateTo(mod)"
      >
        <span
          class="material-symbols-outlined text-xl"
          :class="isActive(mod) ? 'text-brand-gold' : 'text-ui-muted-blue'"
        >
          {{ mod.icon }}
        </span>
        <span class="text-sm">{{ mod.name }}</span>

        <!-- 未启用标记 -->
        <span
          v-if="!mod.enabled"
          class="ml-auto text-[10px] text-ui-muted-blue bg-ui-header-bg px-1.5 py-0.5 rounded"
        >
          即将推出
        </span>
      </button>
    </nav>

    <!-- 设置按钮（底部独立） -->
    <div v-if="settingsModule" class="px-3 pb-2">
      <div class="border-t border-ui-border mb-2"></div>
      <button
        class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200"
        :class="[
          isActive(settingsModule)
            ? 'bg-white border border-brand-gold shadow-card text-ui-heading-blue font-medium'
            : 'text-ui-muted-blue hover:bg-white hover:shadow-card border border-transparent'
        ]"
        @click="navigateTo(settingsModule)"
      >
        <span
          class="material-symbols-outlined text-xl"
          :class="isActive(settingsModule) ? 'text-brand-gold' : 'text-ui-muted-blue'"
        >settings</span>
        <span class="text-sm">{{ settingsModule.name }}</span>
      </button>
    </div>

    <!-- 底部升级卡片（来自设计稿） -->
    <div class="p-4 m-3 mb-6 bg-white rounded-xl border border-ui-border">
      <div class="flex items-center justify-between mb-2">
        <span class="text-xs font-medium text-ui-heading-blue">Elite Access</span>
        <span class="text-[10px] text-ui-muted-blue">75%</span>
      </div>
      <div class="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div class="h-full bg-brand-gold rounded-full" style="width: 75%"></div>
      </div>
      <p class="text-[10px] text-ui-muted-blue mt-2">升级以解锁全部功能</p>
    </div>
  </aside>
</template>
