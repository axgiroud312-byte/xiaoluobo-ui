<script setup lang="ts">
import { useBatchImageStore } from '../store/batch-image.store'

const store = useBatchImageStore()
</script>

<template>
  <div class="bg-white border border-ui-border rounded-xl p-5">
    <h2 class="font-serif font-bold text-lg text-ui-heading-blue flex items-center gap-2 mb-4">
      <span class="material-symbols-outlined text-brand-gold">collections</span>
      预览档案馆
    </h2>

    <!-- 有图片时显示网格 -->
    <div v-if="store.generatedImages.length > 0" class="grid grid-cols-6 gap-3">
      <div
        v-for="(img, i) in store.generatedImages"
        :key="i"
        class="group relative aspect-square rounded-xl overflow-hidden border border-ui-border hover:border-brand-gold hover:shadow-card-hover transition-all cursor-pointer"
      >
        <img
          :src="'file://' + img.path"
          :alt="img.name"
          class="w-full h-full object-cover"
        />
        <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
          <p class="text-white text-xs truncate">{{ img.name }}</p>
        </div>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else class="flex flex-col items-center justify-center py-12 text-ui-border">
      <span class="material-symbols-outlined text-5xl mb-3">photo_library</span>
      <p class="text-sm text-ui-muted-blue">运行任务后，生成的图片将在此显示</p>
    </div>
  </div>
</template>
