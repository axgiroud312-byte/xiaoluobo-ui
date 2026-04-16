<script setup lang="ts">
import { useBatchImageStore } from '../store/batch-image.store'
import { IMAGE_MODEL_CHAIN, TEXT_MODEL_CHAIN, VISION_MODEL_CHAIN } from '@shared/constants/models'

const store = useBatchImageStore()
</script>

<template>
  <div class="grid grid-cols-3 gap-4 p-4 bg-ui-header-bg rounded-xl border border-ui-border">
    <!-- 图片模型 -->
    <div>
      <label class="text-[10px] text-ui-muted-blue tracking-widest uppercase block mb-1.5">核心引擎</label>
      <select
        v-model="store.imageModel"
        class="w-full bg-white border border-ui-border rounded-lg px-3 py-2 text-sm text-ui-deep-blue focus:border-brand-gold focus:ring-1 focus:ring-brand-gold outline-none"
      >
        <option v-for="model in IMAGE_MODEL_CHAIN" :key="model" :value="model">
          {{ model }}
        </option>
      </select>
    </div>

    <!-- 文字模型 -->
    <div>
      <label class="text-[10px] text-ui-muted-blue tracking-widest uppercase block mb-1.5">语义理解模型</label>
      <select
        v-model="store.textModel"
        class="w-full bg-white border border-ui-border rounded-lg px-3 py-2 text-sm text-ui-deep-blue focus:border-brand-gold focus:ring-1 focus:ring-brand-gold outline-none"
      >
        <option v-for="model in TEXT_MODEL_CHAIN" :key="model" :value="model">
          {{ model }}
        </option>
      </select>
    </div>

    <!-- 视觉模型 -->
    <div>
      <label class="text-[10px] text-ui-muted-blue tracking-widest uppercase block mb-1.5">视觉权重模型</label>
      <select
        v-model="store.visionModel"
        class="w-full bg-white border border-ui-border rounded-lg px-3 py-2 text-sm text-ui-deep-blue focus:border-brand-gold focus:ring-1 focus:ring-brand-gold outline-none"
      >
        <option v-for="model in VISION_MODEL_CHAIN" :key="model" :value="model">
          {{ model }}
        </option>
      </select>
    </div>
  </div>
</template>
