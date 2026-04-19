<script setup lang="ts">
import { useRouter, useRoute } from 'vue-router'
import { modules } from '@shared/constants/modules.config'

const router = useRouter()
const route = useRoute()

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
  <aside
    class="flex flex-col shrink-0 overflow-hidden"
    style="
      width: 280px;
      background: #111827;
      border-right: 1px solid rgba(255, 255, 255, 0.06);
    "
  >
    <!-- 顶部内边距区 -->
    <div class="flex-1 overflow-y-auto custom-scrollbar px-5 pt-8 pb-4">

      <!-- 板块标题 -->
      <p
        class="text-[9px] font-black uppercase mb-6 px-2"
        style="color:#7A85A0; letter-spacing:0.32em;"
      >WORKSPACE</p>

      <!-- 主模块列表 -->
      <nav class="space-y-1">
        <button
          v-for="mod in mainModules"
          :key="mod.id"
          class="w-full flex items-center gap-3.5 px-3.5 py-3 rounded-lg text-left text-sm transition-all duration-200 group"
          :style="isActive(mod) ? {
            background: 'rgba(201, 168, 76, 0.09)',
            borderLeft: '2px solid #C9A84C',
            paddingLeft: '14px',
            color: '#F0EDEB',
            fontWeight: '700',
            boxShadow: 'inset 2px 0 0 rgba(201,168,76,0)', // visual trick for spacing
          } : {
            background: 'transparent',
            borderLeft: '2px solid transparent',
            color: '#7A85A0',
          }"
          @mouseenter="(e: MouseEvent) => {
            if (!isActive(mod)) {
              const el = e.currentTarget as HTMLElement
              el.style.background = 'rgba(255,255,255,0.04)'
              el.style.color = '#E8ECF4'
            }
          }"
          @mouseleave="(e: MouseEvent) => {
            if (!isActive(mod)) {
              const el = e.currentTarget as HTMLElement
              el.style.background = 'transparent'
              el.style.color = '#7A85A0'
            }
          }"
          @click="navigateTo(mod)"
        >
          <!-- 图标 -->
          <span
            class="material-symbols-outlined text-[20px] shrink-0 transition-colors"
            :style="isActive(mod) ? { color: '#C9A84C' } : { color: '#4B5472' }"
          >{{ mod.icon }}</span>

          <!-- 名称 -->
          <span class="flex-1 tracking-tight">{{ mod.name }}</span>

          <!-- 即将推出标签 -->
          <span
            v-if="!mod.enabled"
            class="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide"
            style="background: rgba(255,255,255,0.06); color:#4B5472;"
          >Soon</span>
        </button>
      </nav>

      <!-- 分割线 -->
      <div class="my-6 mx-2" style="height:1px; background: rgba(255,255,255,0.06);"></div>

      <!-- 系统设置 -->
      <p
        class="text-[9px] font-black uppercase mb-4 px-2"
        style="color:#7A85A0; letter-spacing:0.32em;"
      >SYSTEM</p>

      <div v-if="settingsModule">
        <button
          class="w-full flex items-center gap-3.5 px-3.5 py-3 rounded-lg text-left text-sm transition-all duration-200"
          :style="isActive(settingsModule) ? {
            background: 'rgba(201, 168, 76, 0.09)',
            borderLeft: '2px solid #C9A84C',
            color: '#F0EDEB',
            fontWeight: '700',
          } : {
            background: 'transparent',
            borderLeft: '2px solid transparent',
            color: '#7A85A0',
          }"
          @mouseenter="(e: MouseEvent) => {
            if (!isActive(settingsModule!)) {
              const el = e.currentTarget as HTMLElement
              el.style.background = 'rgba(255,255,255,0.04)'
              el.style.color = '#E8ECF4'
            }
          }"
          @mouseleave="(e: MouseEvent) => {
            if (!isActive(settingsModule!)) {
              const el = e.currentTarget as HTMLElement
              el.style.background = 'transparent'
              el.style.color = '#7A85A0'
            }
          }"
          @click="navigateTo(settingsModule)"
        >
          <span
            class="material-symbols-outlined text-[20px] shrink-0"
            :style="isActive(settingsModule) ? { color: '#C9A84C' } : { color: '#4B5472' }"
          >settings</span>
          <span class="tracking-tight">{{ settingsModule.name }}</span>
        </button>
      </div>
    </div>

    <!-- ── 底部 Premium 卡片 ── -->
    <div class="px-5 pb-6">
      <div
        class="rounded-xl p-5 relative overflow-hidden"
        style="
          background: linear-gradient(135deg, #1C2133 0%, #242A3A 100%);
          border: 1px solid rgba(201,168,76,0.18);
          box-shadow: 0 4px 24px rgba(0,0,0,0.40);
        "
      >
        <!-- 右上角装饰光斑 -->
        <div
          class="absolute -top-6 -right-6 w-24 h-24 rounded-full pointer-events-none"
          style="background: radial-gradient(circle, rgba(201,168,76,0.12) 0%, transparent 70%);"
        ></div>

        <!-- 标题行 -->
        <div class="flex items-center justify-between mb-3">
          <span
            class="text-[9px] font-black uppercase tracking-[0.25em]"
            style="color:#C9A84C;"
          >PREMIUM PLAN</span>
          <span class="text-[9px] font-bold" style="color:#7A85A0;">75%</span>
        </div>

        <!-- 进度条 -->
        <div
          class="h-[3px] rounded-full mb-4 overflow-hidden"
          style="background: rgba(255,255,255,0.08);"
        >
          <div
            class="h-full rounded-full w-3/4"
            style="background: linear-gradient(to right, #C9A84C, #D4B96A); box-shadow: 0 0 8px rgba(201,168,76,0.5);"
          ></div>
        </div>

        <!-- 升级按钮 -->
        <button
          class="w-full py-2.5 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-200"
          style="
            background: transparent;
            border: 1px solid rgba(201,168,76,0.40);
            color: #C9A84C;
          "
          @mouseenter="(e: MouseEvent) => {
            const el = e.currentTarget as HTMLElement
            el.style.background = '#C9A84C'
            el.style.color = '#0A0C12'
            el.style.borderColor = '#C9A84C'
          }"
          @mouseleave="(e: MouseEvent) => {
            const el = e.currentTarget as HTMLElement
            el.style.background = 'transparent'
            el.style.color = '#C9A84C'
            el.style.borderColor = 'rgba(201,168,76,0.40)'
          }"
        >
          升级到 Obsidian
        </button>
      </div>
    </div>
  </aside>
</template>
