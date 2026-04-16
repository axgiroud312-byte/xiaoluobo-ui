<script setup lang="ts">
import { useBatchImageStore } from '../store/batch-image.store'
import { IMAGE_MODEL_CHAIN, TEXT_MODEL_CHAIN, VISION_MODEL_CHAIN } from '@shared/constants/models'

const store = useBatchImageStore()
</script>

<template>
  <section class="app-card p-8 flex flex-wrap lg:flex-nowrap items-end gap-8 bg-ui-sidebar-bg/30">
    <!-- 图片模型 -->
    <div class="flex-1 min-w-[200px]">
      <label class="form-label">Core Engine / 图像生成核心</label>
      <div class="relative group">
        <select
          v-model="store.imageModel"
          class="w-full bg-white border border-ui-border rounded-lg px-5 py-4 font-bold text-sm text-ui-deep-blue focus:ring-2 focus:ring-brand-gold/30 focus:border-brand-gold appearance-none cursor-pointer transition-all"
        >
          <option v-for="model in IMAGE_MODEL_CHAIN" :key="model" :value="model">
            {{ model }}
          </option>
        </select>
        <span class="material-symbols-outlined absolute right-4 top-4 text-ui-muted-blue group-hover:text-brand-gold transition-colors pointer-events-none">stat_minus_1</span>
      </div>
    </div>

    <!-- 文字模型 -->
    <div class="flex-1 min-w-[200px]">
      <label class="form-label">Linguistic Mod / 语义理解</label>
      <div class="relative group">
        <select
          v-model="store.textModel"
          class="w-full bg-white border border-ui-border rounded-lg px-5 py-4 font-bold text-sm text-ui-deep-blue focus:ring-2 focus:ring-brand-gold/30 focus:border-brand-gold appearance-none cursor-pointer transition-all"
        >
          <option v-for="model in TEXT_MODEL_CHAIN" :key="model" :value="model">
            {{ model }}
          </option>
        </select>
        <span class="material-symbols-outlined absolute right-4 top-4 text-ui-muted-blue group-hover:text-brand-gold transition-colors pointer-events-none">stat_minus_1</span>
      </div>
    </div>

    <!-- 视觉模型 -->
    <div class="flex-1 min-w-[200px]">
      <label class="form-label">Aesthetic Bias / 视觉权重</label>
      <div class="relative group">
        <select
          v-model="store.visionModel"
          class="w-full bg-white border border-ui-border rounded-lg px-5 py-4 font-bold text-sm text-ui-deep-blue focus:ring-2 focus:ring-brand-gold/30 focus:border-brand-gold appearance-none cursor-pointer transition-all"
        >
          <option v-for="model in VISION_MODEL_CHAIN" :key="model" :value="model">
            {{ model }}
          </option>
        </select>
        <span class="material-symbols-outlined absolute right-4 top-4 text-ui-muted-blue group-hover:text-brand-gold transition-colors pointer-events-none">stat_minus_1</span>
      </div>
    </div>
  </section>
</template>
