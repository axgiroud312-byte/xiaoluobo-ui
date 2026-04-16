<script setup lang="ts">
import { computed } from 'vue'
import { DESIGN_CATEGORIES } from '@shared/constants/design-styles'
import type { DesignStyleSelection } from '@shared/types/task.types'

const props = defineProps<{
  modelValue: DesignStyleSelection
}>()

const emit = defineEmits<{
  'update:modelValue': [value: DesignStyleSelection]
}>()

// 当前类目对应的风格列表
const currentStyles = computed(() => {
  const cat = DESIGN_CATEGORIES.find(c => c.name === props.modelValue.category)
  return cat?.styles ?? []
})

// 类目变更时清空风格选择
function onCategoryChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  emit('update:modelValue', { category: value, style: null })
}

// 风格变更
function onStyleChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  emit('update:modelValue', {
    category: props.modelValue.category,
    style: value || null
  })
}
</script>

<template>
  <div class="space-y-3">
    <!-- 产品类目下拉 -->
    <div>
      <label class="text-xs text-ui-muted-blue block mb-1.5">产品类目</label>
      <select
        :value="modelValue.category"
        class="w-full bg-white border border-ui-border rounded-lg px-3 py-2 text-sm focus:border-brand-gold focus:ring-1 focus:ring-brand-gold outline-none"
        @change="onCategoryChange"
      >
        <option value="">请选择产品类目</option>
        <option
          v-for="cat in DESIGN_CATEGORIES"
          :key="cat.id"
          :value="cat.name"
        >
          {{ cat.name }}
        </option>
      </select>
    </div>

    <!-- 设计风格下拉（依赖类目） -->
    <div>
      <label class="text-xs text-ui-muted-blue block mb-1.5">设计风格</label>
      <select
        :value="modelValue.style ?? ''"
        :disabled="!modelValue.category"
        class="w-full bg-white border border-ui-border rounded-lg px-3 py-2 text-sm focus:border-brand-gold focus:ring-1 focus:ring-brand-gold outline-none disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed"
        @change="onStyleChange"
      >
        <option value="">{{ modelValue.category ? '请选择设计风格' : '请先选择类目' }}</option>
        <option
          v-for="(style, idx) in currentStyles"
          :key="idx"
          :value="style"
        >
          {{ idx + 1 }}. {{ style }}
        </option>
      </select>
    </div>

    <!-- 已选标签展示 -->
    <div v-if="modelValue.category && modelValue.style" class="flex items-center gap-2 flex-wrap">
      <span class="inline-flex items-center gap-1 bg-brand-gold-light text-ui-heading-blue text-xs px-2.5 py-1 rounded-full border border-brand-gold/20">
        <span class="material-symbols-outlined text-sm text-brand-gold">palette</span>
        {{ modelValue.category }} · {{ modelValue.style }}
      </span>
    </div>
  </div>
</template>
