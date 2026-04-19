<script setup lang="ts">
import { useBatchImageStore } from '../store/batch-image.store'
import { PAGE_ATTRIBUTES } from '@shared/constants/models'

const store = useBatchImageStore()

function isSelected(slideNumber: number): boolean {
  return store.selectedGroupIds.includes(slideNumber)
}
</script>

<template>
  <div class="app-card p-8 flex flex-col">
    <!-- 卡片标题 -->
    <div class="flex items-center justify-between mb-8 border-b border-ui-border pb-6">
      <div class="flex items-center gap-4">
        <div class="w-12 h-12 bg-brand-gold/10 text-brand-gold rounded-lg flex items-center justify-center border border-brand-gold/30">
          <span class="material-symbols-outlined text-2xl">psychology_alt</span>
        </div>
        <h3 class="text-xl font-black text-ui-heading-blue">提示词战略矩阵</h3>
      </div>
      <div class="flex gap-6">
        <button
          class="text-[10px] font-black text-ui-heading-blue hover:text-brand-gold transition-all uppercase tracking-widest"
          @click="store.selectAllGroups"
        >
          {{ store.selectedGroupIds.length === (store.hasPromptGroups ? store.promptGroups.length : 10) ? 'Deselect All' : 'Select All' }}
        </button>
        <button
          class="text-[10px] font-black text-ui-muted-blue hover:text-ui-deep-blue transition-all uppercase tracking-widest"
          @click="store.resetForm"
        >
          Reset Core
        </button>
      </div>
    </div>

    <!-- 已生成提示词：显示10组卡片 -->
    <div v-if="store.hasPromptGroups" class="grid grid-cols-1 md:grid-cols-2 gap-5 max-h-[520px] overflow-y-auto pr-3 custom-scrollbar">
      <button
        v-for="group in store.promptGroups"
        :key="group.slideNumber"
        class="p-5 rounded-xl text-left transition-all duration-200 flex items-start gap-4"
        :class="[
          isSelected(group.slideNumber)
            ? 'border-2 border-brand-gold bg-brand-gold/5 shadow-sm'
            : 'border border-ui-border bg-ui-hover-bg hover:border-brand-gold/50 group cursor-pointer'
        ]"
        @click="store.toggleGroupSelection(group.slideNumber)"
      >
        <!-- 选中/未选中标记 -->
        <div
          class="w-8 h-8 rounded flex items-center justify-center shrink-0"
          :class="[
            isSelected(group.slideNumber)
              ? 'bg-brand-gold text-ui-deep-blue shadow-sm'
              : 'border-2 border-ui-border bg-ui-sidebar-bg group-hover:border-brand-gold transition-all'
          ]"
        >
          <span v-if="isSelected(group.slideNumber)" class="material-symbols-outlined text-lg font-black">done_all</span>
        </div>

        <div class="flex-1 min-w-0">
          <h4
            class="font-black text-sm mb-1.5"
            :class="isSelected(group.slideNumber) ? 'text-ui-heading-blue' : 'text-ui-deep-blue group-hover:text-ui-heading-blue'"
          >
            Matrix {{ String(group.slideNumber).padStart(2, '0') }}: {{ group.pageAttribute }}
          </h4>
          <p class="text-xs text-ui-muted-blue leading-relaxed line-clamp-2">
            {{ group.mainTitle }} · {{ group.designStyle }}
          </p>
        </div>
      </button>
    </div>

    <!-- 未生成提示词：可预选的10组页面属性 -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-5 max-h-[520px] overflow-y-auto pr-3 custom-scrollbar">
      <button
        v-for="attr in PAGE_ATTRIBUTES"
        :key="attr.slideNumber"
        class="p-5 rounded-xl text-left transition-all duration-200 flex items-start gap-4 cursor-pointer"
        :class="[
          isSelected(attr.slideNumber)
            ? 'border-2 border-brand-gold bg-brand-gold/5 shadow-sm'
            : 'border border-ui-border bg-ui-hover-bg hover:border-brand-gold/50 group'
        ]"
        @click="store.toggleGroupSelection(attr.slideNumber)"
      >
        <div
          class="w-8 h-8 rounded flex items-center justify-center shrink-0"
          :class="[
            isSelected(attr.slideNumber)
              ? 'bg-brand-gold text-ui-deep-blue shadow-sm'
              : 'border-2 border-ui-border bg-ui-sidebar-bg group-hover:border-brand-gold transition-all'
          ]"
        >
          <span v-if="isSelected(attr.slideNumber)" class="material-symbols-outlined text-lg font-black">done_all</span>
        </div>
        <div>
          <h4
            class="font-black text-sm mb-1.5"
            :class="isSelected(attr.slideNumber) ? 'text-ui-heading-blue' : 'text-ui-deep-blue group-hover:text-ui-heading-blue'"
          >
            Matrix {{ String(attr.slideNumber).padStart(2, '0') }}: {{ attr.nameEn }}
          </h4>
          <p class="text-xs text-ui-muted-blue leading-relaxed">{{ attr.name }}</p>
        </div>
      </button>
    </div>

    <!-- 加载中状态 -->
    <div
      v-if="store.promptGenerating"
      class="flex items-center justify-center py-16"
    >
      <div class="flex items-center gap-3 text-ui-muted-blue">
        <svg class="animate-spin w-5 h-5 text-brand-gold" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <span class="text-sm font-bold">正在生成提示词...</span>
      </div>
    </div>
  </div>
</template>
