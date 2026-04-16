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
  <aside class="w-72 bg-ui-sidebar-bg border-r border-ui-border flex flex-col p-8 shrink-0 overflow-hidden">
    <!-- 菜单标题 -->
    <div class="mb-12">
      <p class="text-[10px] font-black text-ui-muted-blue uppercase tracking-[0.2em] mb-8 px-2">Essential Protocols</p>

      <!-- 模块菜单 -->
      <nav class="space-y-4">
        <button
          v-for="mod in mainModules"
          :key="mod.id"
          class="w-full flex items-center gap-4 p-4 rounded-xl text-left text-sm transition-all duration-200"
          :class="[
            isActive(mod)
              ? 'bg-brand-gold/10 text-ui-heading-blue border border-brand-gold/30 font-bold'
              : 'text-ui-muted-blue hover:text-ui-heading-blue hover:bg-white/50 border border-transparent group'
          ]"
          @click="navigateTo(mod)"
        >
          <span
            class="material-symbols-outlined text-xl transition-colors"
            :class="isActive(mod) ? 'text-brand-gold' : 'group-hover:text-brand-gold'"
          >
            {{ mod.icon }}
          </span>
          <span>{{ mod.name }}</span>

          <!-- 未启用标记 -->
          <span
            v-if="!mod.enabled"
            class="ml-auto text-[9px] text-ui-muted-blue bg-ui-header-bg px-1.5 py-0.5 rounded font-medium"
          >
            即将推出
          </span>
        </button>
      </nav>
    </div>

    <!-- 设置按钮 -->
    <div v-if="settingsModule" class="mb-4">
      <button
        class="w-full flex items-center gap-4 p-4 rounded-xl text-left text-sm transition-all duration-200"
        :class="[
          isActive(settingsModule)
            ? 'bg-brand-gold/10 text-ui-heading-blue border border-brand-gold/30 font-bold'
            : 'text-ui-muted-blue hover:text-ui-heading-blue hover:bg-white/50 border border-transparent group'
        ]"
        @click="navigateTo(settingsModule)"
      >
        <span
          class="material-symbols-outlined text-xl transition-colors"
          :class="isActive(settingsModule) ? 'text-brand-gold' : 'group-hover:text-brand-gold'"
        >settings</span>
        <span>{{ settingsModule.name }}</span>
      </button>
    </div>

    <!-- 底部升级卡片 -->
    <div class="mt-auto app-card p-6 bg-white border-brand-gold/20">
      <div class="flex items-center justify-between mb-4">
        <span class="font-bold text-[10px] text-ui-heading-blue tracking-widest uppercase">Elite Access</span>
        <span class="text-[10px] text-ui-muted-blue">75%</span>
      </div>
      <div class="h-1 bg-ui-sidebar-bg rounded-full w-full mb-6 overflow-hidden">
        <div class="h-full bg-brand-gold w-3/4 rounded-full"></div>
      </div>
      <button class="w-full bg-transparent border border-brand-gold text-ui-heading-blue text-[10px] font-black py-3 rounded-lg hover:bg-brand-gold transition-all uppercase tracking-widest">
        Upgrade to Obsidian
      </button>
    </div>
  </aside>
</template>
