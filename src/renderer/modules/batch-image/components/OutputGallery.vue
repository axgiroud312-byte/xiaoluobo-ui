<script setup lang="ts">
import { useBatchImageStore } from '../store/batch-image.store'

const store = useBatchImageStore()
</script>

<template>
  <section class="app-card p-8 bg-ui-sidebar-bg/20">
    <!-- 标题栏 -->
    <div class="flex items-center justify-between mb-8 border-b border-ui-border pb-6">
      <div class="flex items-center gap-4">
        <div class="w-12 h-12 bg-brand-gold text-ui-deep-blue rounded-lg flex items-center justify-center shadow-sm">
          <span class="material-symbols-outlined text-2xl font-bold">gallery_thumbnail</span>
        </div>
        <h3 class="text-xl font-black text-ui-heading-blue">预览档案馆</h3>
      </div>
      <div class="flex gap-3">
        <button class="ghost-button w-10 h-10 p-0">
          <span class="material-symbols-outlined text-ui-muted-blue">arrow_back_ios_new</span>
        </button>
        <button class="ghost-button w-10 h-10 p-0">
          <span class="material-symbols-outlined text-ui-muted-blue">arrow_forward_ios</span>
        </button>
      </div>
    </div>

    <!-- 有图片时显示网格 -->
    <div v-if="store.generatedImages.length > 0" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-8">
      <div
        v-for="(img, i) in store.generatedImages"
        :key="i"
        class="group cursor-pointer"
      >
        <div class="aspect-square rounded-lg mb-3 relative overflow-hidden bg-ui-sidebar-bg border border-ui-border group-hover:border-brand-gold transition-all duration-300">
          <img
            :src="'safe-file://' + encodeURI(img.path)"
            :alt="img.name"
            class="w-full h-full object-cover transition-all duration-500"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-ui-deep-blue/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
          <div class="absolute top-2 right-2 bg-brand-gold text-ui-deep-blue px-2 py-0.5 rounded text-[8px] font-black shadow-sm">
            ARCHIVE-{{ String.fromCharCode(65 + i) }}
          </div>
        </div>
        <div class="flex items-center gap-2 px-1">
          <span class="material-symbols-outlined text-sm text-brand-gold">inventory</span>
          <span class="font-black text-[10px] text-ui-muted-blue group-hover:text-ui-heading-blue transition-colors uppercase tracking-widest truncate">
            {{ img.name }}
          </span>
        </div>
      </div>

      <!-- 新建占位 -->
      <div class="group cursor-pointer">
        <div class="aspect-square border-2 border-dashed border-ui-border rounded-lg mb-3 transition-all duration-300 hover:border-brand-gold hover:bg-brand-gold/5 flex items-center justify-center">
          <span class="material-symbols-outlined text-4xl text-ui-border group-hover:text-brand-gold transition-colors">create_new_folder</span>
        </div>
        <div class="flex items-center gap-2 px-1 opacity-40 group-hover:opacity-100 transition-opacity">
          <span class="material-symbols-outlined text-sm text-ui-deep-blue">inventory</span>
          <span class="font-black text-[10px] uppercase text-ui-deep-blue tracking-widest truncate">Initiate Archive</span>
        </div>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-8">
      <div
        v-for="i in 5"
        :key="i"
        class="group cursor-default"
      >
        <div class="aspect-square rounded-lg mb-3 bg-ui-sidebar-bg border border-ui-border flex items-center justify-center">
          <span class="material-symbols-outlined text-3xl text-ui-border">image</span>
        </div>
        <div class="flex items-center gap-2 px-1">
          <span class="material-symbols-outlined text-sm text-ui-border">inventory</span>
          <span class="font-black text-[10px] text-ui-border uppercase tracking-widest">Awaiting_Data</span>
        </div>
      </div>

      <!-- 新建占位 -->
      <div class="group cursor-pointer">
        <div class="aspect-square border-2 border-dashed border-ui-border rounded-lg mb-3 transition-all duration-300 hover:border-brand-gold hover:bg-brand-gold/5 flex items-center justify-center">
          <span class="material-symbols-outlined text-4xl text-ui-border group-hover:text-brand-gold transition-colors">create_new_folder</span>
        </div>
        <div class="flex items-center gap-2 px-1 opacity-40 group-hover:opacity-100 transition-opacity">
          <span class="material-symbols-outlined text-sm text-ui-deep-blue">inventory</span>
          <span class="font-black text-[10px] uppercase text-ui-deep-blue tracking-widest">Initiate Archive</span>
        </div>
      </div>
    </div>
  </section>
</template>
