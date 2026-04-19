<script setup lang="ts">
import { useBatchImageStore } from '../store/batch-image.store'
import { IMAGE_MODEL_CHAIN, TEXT_MODEL_CHAIN, VISION_MODEL_CHAIN } from '@shared/constants/models'

const store = useBatchImageStore()
</script>

<template>
  <section class="app-card p-7 flex flex-wrap lg:flex-nowrap items-end gap-7">
    <!-- 图片模型 -->
    <div class="flex-1 min-w-[200px]">
      <label class="form-label">Core Engine / 图像生成核心</label>
      <div class="relative group">
        <select
          v-model="store.imageModel"
          class="w-full rounded-lg px-5 py-3.5 font-bold text-sm appearance-none cursor-pointer transition-all focus:outline-none"
          style="
            background: rgba(255,255,255,0.05);
            border: 1px solid rgba(255,255,255,0.12);
            color: #E8ECF4;
          "
        >
          <option
            v-for="model in IMAGE_MODEL_CHAIN"
            :key="model"
            :value="model"
            style="background:#1C2133; color:#E8ECF4;"
          >{{ model }}</option>
        </select>
        <span class="material-symbols-outlined absolute right-4 top-3.5 pointer-events-none transition-colors" style="color:#7A85A0; font-size:18px;">expand_more</span>
      </div>
    </div>

    <!-- 文字模型 -->
    <div class="flex-1 min-w-[200px]">
      <label class="form-label">Linguistic Mod / 语义理解</label>
      <div class="relative group">
        <select
          v-model="store.textModel"
          class="w-full rounded-lg px-5 py-3.5 font-bold text-sm appearance-none cursor-pointer transition-all focus:outline-none"
          style="
            background: rgba(255,255,255,0.05);
            border: 1px solid rgba(255,255,255,0.12);
            color: #E8ECF4;
          "
        >
          <option
            v-for="model in TEXT_MODEL_CHAIN"
            :key="model"
            :value="model"
            style="background:#1C2133; color:#E8ECF4;"
          >{{ model }}</option>
        </select>
        <span class="material-symbols-outlined absolute right-4 top-3.5 pointer-events-none transition-colors" style="color:#7A85A0; font-size:18px;">expand_more</span>
      </div>
    </div>

    <!-- 视觉模型 -->
    <div class="flex-1 min-w-[200px]">
      <label class="form-label">Aesthetic Bias / 视觉权重</label>
      <div class="relative group">
        <select
          v-model="store.visionModel"
          class="w-full rounded-lg px-5 py-3.5 font-bold text-sm appearance-none cursor-pointer transition-all focus:outline-none"
          style="
            background: rgba(255,255,255,0.05);
            border: 1px solid rgba(255,255,255,0.12);
            color: #E8ECF4;
          "
        >
          <option
            v-for="model in VISION_MODEL_CHAIN"
            :key="model"
            :value="model"
            style="background:#1C2133; color:#E8ECF4;"
          >{{ model }}</option>
        </select>
        <span class="material-symbols-outlined absolute right-4 top-3.5 pointer-events-none transition-colors" style="color:#7A85A0; font-size:18px;">expand_more</span>
      </div>
    </div>
  </section>
</template>
