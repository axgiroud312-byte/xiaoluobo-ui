<script setup lang="ts">
import { useBatchImageStore } from '../store/batch-image.store'
import { PAGE_ATTRIBUTES } from '@shared/constants/models'

const store = useBatchImageStore()

function isSelected(slideNumber: number): boolean {
  return store.selectedGroupIds.includes(slideNumber)
}
</script>

<template>
  <div class="bg-white border border-ui-border rounded-xl p-5">
    <div class="flex items-center justify-between mb-4">
      <h2 class="font-serif font-bold text-lg text-ui-heading-blue flex items-center gap-2">
        <span class="material-symbols-outlined text-brand-gold">grid_view</span>
        提示词战略矩阵
      </h2>
      <button
        v-if="store.hasPromptGroups"
        class="text-xs text-ui-muted-blue hover:text-brand-gold transition-colors"
        @click="store.selectAllGroups"
      >
        {{ store.selectedGroupIds.length === store.promptGroups.length ? '取消全选' : '全选' }}
      </button>
    </div>

    <!-- 已生成提示词：显示10组卡片 -->
    <div v-if="store.hasPromptGroups" class="grid grid-cols-2 gap-3">
      <button
        v-for="group in store.promptGroups"
        :key="group.slideNumber"
        class="p-3 rounded-xl border-2 text-left transition-all duration-200"
        :class="[
          isSelected(group.slideNumber)
            ? 'border-brand-gold bg-brand-gold-light shadow-card'
            : 'border-ui-border hover:border-brand-gold hover:shadow-card'
        ]"
        @click="store.toggleGroupSelection(group.slideNumber)"
      >
        <div class="flex items-start justify-between">
          <div class="flex-1 min-w-0">
            <p class="text-[10px] text-ui-muted-blue uppercase tracking-wider">
              矩阵 {{ String(group.slideNumber).padStart(2, '0') }}
            </p>
            <p class="text-sm font-medium text-ui-heading-blue mt-0.5 truncate">
              {{ group.pageAttribute }}
            </p>
            <p class="text-xs text-ui-muted-blue mt-1 line-clamp-2">
              {{ group.mainTitle }}
            </p>
          </div>
          <div
            class="w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ml-2 mt-0.5"
            :class="[
              isSelected(group.slideNumber)
                ? 'border-brand-gold bg-brand-gold'
                : 'border-ui-border'
            ]"
          >
            <span
              v-if="isSelected(group.slideNumber)"
              class="material-symbols-outlined text-white text-sm"
            >
              check
            </span>
          </div>
        </div>
      </button>
    </div>

    <!-- 未生成提示词：显示默认10组属性 -->
    <div v-else class="grid grid-cols-2 gap-3">
      <div
        v-for="attr in PAGE_ATTRIBUTES"
        :key="attr.slideNumber"
        class="p-3 rounded-xl border border-ui-border bg-ui-hover-bg"
      >
        <p class="text-[10px] text-ui-muted-blue uppercase tracking-wider">
          矩阵 {{ String(attr.slideNumber).padStart(2, '0') }}
        </p>
        <p class="text-sm font-medium text-ui-heading-blue mt-0.5">
          {{ attr.name }}
        </p>
        <p class="text-xs text-ui-border mt-1">{{ attr.nameEn }}</p>
      </div>
    </div>

    <!-- 加载中状态 -->
    <div
      v-if="store.promptGenerating"
      class="flex items-center justify-center py-12"
    >
      <div class="flex items-center gap-3 text-ui-muted-blue">
        <svg class="animate-spin w-5 h-5 text-brand-gold" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <span class="text-sm">正在生成提示词...</span>
      </div>
    </div>
  </div>
</template>
