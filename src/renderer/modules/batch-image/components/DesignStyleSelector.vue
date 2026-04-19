<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { DESIGN_CATEGORIES } from '@shared/constants/design-styles'
import type { DesignStyleSelection } from '@shared/types/task.types'

const props = defineProps<{
  modelValue: DesignStyleSelection
  extraCategories: string[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: DesignStyleSelection]
  'update:extraCategories': [value: string[]]
}>()

// 多类目展开
const showMultiCategory = ref(false)

// 搜索关键词
const styleSearch = ref('')
// 下拉是否展开
const dropdownOpen = ref(false)
const searchInput = ref<HTMLInputElement>()

// 手动输入模式
const manualMode = ref(false)
const manualInput = ref('')

function toggleManualMode() {
  manualMode.value = !manualMode.value
  if (manualMode.value) {
    // 切换到手动模式：把已选风格填入输入框
    manualInput.value = props.modelValue.style ?? ''
    dropdownOpen.value = false
  } else {
    // 切换回列表模式：清空手动输入
    manualInput.value = ''
    emit('update:modelValue', { category: props.modelValue.category, style: null })
  }
}

function onManualInput(val: string) {
  manualInput.value = val
  emit('update:modelValue', {
    category: props.modelValue.category,
    style: val.trim() || null
  })
}

// 当前类目对应的风格列表
const currentStyles = computed(() => {
  const cat = DESIGN_CATEGORIES.find(c => c.name === props.modelValue.category)
  return cat?.styles ?? []
})

// 搜索过滤后的风格
const filteredStyles = computed(() => {
  if (!styleSearch.value) return currentStyles.value
  const kw = styleSearch.value.toLowerCase()
  return currentStyles.value.filter(s => s.toLowerCase().includes(kw))
})

// 类目变更时清空风格和搜索
function onCategoryChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  styleSearch.value = ''
  dropdownOpen.value = false
  manualMode.value = false
  manualInput.value = ''
  emit('update:modelValue', { category: value, style: null })
}

// 选择风格
function selectStyle(style: string) {
  dropdownOpen.value = false
  styleSearch.value = ''
  emit('update:modelValue', {
    category: props.modelValue.category,
    style
  })
}

// 清除风格选择
function clearStyle() {
  emit('update:modelValue', {
    category: props.modelValue.category,
    style: null
  })
}

// 打开下拉并聚焦搜索框
function openDropdown() {
  if (!props.modelValue.category) return
  dropdownOpen.value = true
  nextTick(() => searchInput.value?.focus())
}

// 点击外部关闭
function onClickOutside() {
  dropdownOpen.value = false
  styleSearch.value = ''
}

// 类目切换时关闭下拉
watch(() => props.modelValue.category, () => {
  dropdownOpen.value = false
  styleSearch.value = ''
})
</script>

<template>
  <div class="space-y-3">
    <!-- 产品类目下拉 -->
    <div>
      <label class="form-label">Category / 产品类目</label>
      <select
        :value="modelValue.category"
        class="w-full rounded-lg px-4 py-3 text-sm outline-none"
        style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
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

    <!-- 设计风格：可搜索的自定义下拉 / 手动输入 -->
    <div class="relative" v-click-outside="onClickOutside">
      <!-- Label + 模式切换 -->
      <div class="flex items-center justify-between mb-1.5">
        <label class="form-label !mb-0">Style / 设计风格</label>
        <button
          v-if="modelValue.category"
          type="button"
          class="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider transition-all px-2 py-0.5 rounded"
          :style="manualMode
            ? 'background:rgba(201,168,76,0.15); color:#C9A84C; border:1px solid rgba(201,168,76,0.35);'
            : 'background:rgba(255,255,255,0.05); color:#7A85A0; border:1px solid rgba(255,255,255,0.10);'"
          @click="toggleManualMode"
        >
          <span class="material-symbols-outlined text-xs">{{ manualMode ? 'list' : 'edit' }}</span>
          {{ manualMode ? '从列表选' : '手动输入' }}
        </button>
      </div>

      <!-- 手动输入模式 -->
      <div v-if="manualMode">
        <input
          :value="manualInput"
          type="text"
          placeholder="自由描述设计风格，如：赛博朋克霓虹灯风格、极简纯白日系..."
          class="w-full rounded-lg px-4 py-3 text-sm outline-none transition-all"
          style="background:rgba(255,255,255,0.05); border:1px solid rgba(201,168,76,0.35); color:#E8ECF4;"
          @input="onManualInput(($event.target as HTMLInputElement).value)"
        />
        <p class="text-[10px] text-ui-muted-blue mt-1">输入内容将直接传给 AI 作为设计风格描述</p>
      </div>

      <!-- 列表选择模式 -->
      <template v-else>
        <!-- 显示区域 / 触发器 -->
        <button
          type="button"
          class="w-full rounded-lg px-4 py-3 text-sm text-left flex items-center justify-between transition-all"
          style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12);"
          :class="[
            !modelValue.category ? 'text-gray-400 cursor-not-allowed' : 'hover:border-brand-gold cursor-pointer',
            dropdownOpen ? 'ring-1 ring-brand-gold border-brand-gold' : ''
          ]"
          :disabled="!modelValue.category"
          @click="openDropdown"
        >
          <span :class="modelValue.style ? 'text-ui-deep-blue' : 'text-ui-muted-blue/50'">
            {{ modelValue.style || (modelValue.category ? '点击选择设计风格' : '请先选择类目') }}
          </span>
          <span class="material-symbols-outlined text-lg text-ui-muted-blue">
            {{ dropdownOpen ? 'expand_less' : 'expand_more' }}
          </span>
        </button>

        <!-- 下拉面板 -->
        <Transition
          enter-active-class="transition duration-150 ease-out"
          leave-active-class="transition duration-100 ease-in"
          enter-from-class="opacity-0 -translate-y-1"
          leave-to-class="opacity-0 -translate-y-1"
        >
          <div
            v-if="dropdownOpen"
            class="absolute z-50 top-full left-0 right-0 mt-1 rounded-xl overflow-hidden"
            style="background:#1C2133; border:1px solid rgba(255,255,255,0.12); box-shadow:0 16px 48px rgba(0,0,0,0.60);"
          >
            <!-- 搜索框 -->
            <div class="p-3 border-b border-ui-border">
              <div class="relative">
                <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-ui-muted-blue text-lg">search</span>
                <input
                  ref="searchInput"
                  v-model="styleSearch"
                  type="text"
                  placeholder="搜索风格..."
                  class="w-full pl-9 pr-4 py-2 border border-ui-border rounded-lg text-sm focus:ring-1 focus:ring-brand-gold focus:border-brand-gold outline-none"
                />
              </div>
            </div>

            <!-- 风格列表 -->
            <div class="max-h-52 overflow-y-auto custom-scrollbar">
              <button
                v-for="(style, idx) in filteredStyles"
                :key="idx"
                type="button"
                class="w-full text-left px-4 py-2.5 text-sm hover:bg-brand-gold/5 transition-colors flex items-center gap-2"
                :class="modelValue.style === style ? 'bg-brand-gold/10 text-ui-heading-blue font-bold' : 'text-ui-deep-blue'"
                @click="selectStyle(style)"
              >
                <span
                  class="material-symbols-outlined text-sm"
                  :class="modelValue.style === style ? 'text-brand-gold' : 'text-transparent'"
                >check</span>
                <span class="text-ui-muted-blue text-xs w-5 shrink-0">{{ currentStyles.indexOf(style) + 1 }}.</span>
                {{ style }}
              </button>

              <p v-if="filteredStyles.length === 0" class="text-center text-sm text-ui-muted-blue py-6">
                未找到匹配的风格
              </p>
            </div>
          </div>
        </Transition>
      </template>
    </div>

    <!-- 已选标签 -->
    <div v-if="modelValue.category" class="flex items-center gap-2 flex-wrap">
      <span v-if="modelValue.style" class="inline-flex items-center gap-1.5 bg-brand-gold/10 text-ui-heading-blue text-xs pl-2.5 pr-1.5 py-1 rounded-full border border-brand-gold/20">
        <span class="material-symbols-outlined text-sm text-brand-gold">palette</span>
        {{ modelValue.category }} · {{ modelValue.style }}
        <button
          class="w-4 h-4 rounded-full hover:bg-brand-gold/20 flex items-center justify-center ml-0.5"
          @click="clearStyle"
        >
          <span class="material-symbols-outlined text-xs">close</span>
        </button>
      </span>
      <!-- 额外类目标签 -->
      <span
        v-for="cat in extraCategories"
        :key="cat"
        class="inline-flex items-center gap-1.5 bg-ui-sidebar-bg text-ui-heading-blue text-xs pl-2.5 pr-1.5 py-1 rounded-full border border-ui-border"
      >
        <span class="material-symbols-outlined text-sm text-ui-muted-blue">category</span>
        {{ cat }}
        <button
          class="w-4 h-4 rounded-full hover:bg-red-100 flex items-center justify-center ml-0.5"
          @click="emit('update:extraCategories', extraCategories.filter(c => c !== cat))"
        >
          <span class="material-symbols-outlined text-xs">close</span>
        </button>
      </span>
    </div>

    <!-- 多类目批量按钮 -->
    <div v-if="modelValue.category">
      <button
        type="button"
        class="text-xs text-ui-muted-blue hover:text-brand-gold transition-colors flex items-center gap-1"
        @click="showMultiCategory = !showMultiCategory"
      >
        <span class="material-symbols-outlined text-sm">{{ showMultiCategory ? 'remove' : 'add' }}</span>
        {{ showMultiCategory ? '收起' : '批量添加其他类目' }}
        <span v-if="extraCategories.length > 0" class="bg-brand-gold text-white text-[10px] px-1.5 rounded-full font-bold">
          +{{ extraCategories.length }}
        </span>
      </button>

      <!-- 多类目勾选面板 -->
      <div v-if="showMultiCategory" class="mt-2 border border-ui-border rounded-xl p-3 bg-ui-sidebar-bg/30 grid grid-cols-2 gap-1.5">
        <label
          v-for="cat in DESIGN_CATEGORIES"
          :key="cat.id"
          class="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors"
          :class="[
            cat.name === modelValue.category
              ? 'bg-brand-gold/10 text-ui-heading-blue font-bold cursor-default'
              : extraCategories.includes(cat.name)
                ? 'border text-ui-heading-blue font-semibold'
                : 'hover:bg-ui-hover-bg text-ui-muted-blue'
          ]"
        >
          <input
            v-if="cat.name !== modelValue.category"
            type="checkbox"
            :checked="extraCategories.includes(cat.name)"
            class="w-3.5 h-3.5 rounded border-ui-border text-brand-gold focus:ring-brand-gold"
            @change="
              extraCategories.includes(cat.name)
                ? emit('update:extraCategories', extraCategories.filter(c => c !== cat.name))
                : emit('update:extraCategories', [...extraCategories, cat.name])
            "
          />
          <span v-else class="material-symbols-outlined text-sm text-brand-gold">check_circle</span>
          {{ cat.name }}
          <span v-if="cat.name === modelValue.category" class="text-[10px] text-ui-muted-blue ml-auto">主类目</span>
        </label>
      </div>
    </div>
  </div>
</template>
