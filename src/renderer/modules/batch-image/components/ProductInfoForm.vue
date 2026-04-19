<script setup lang="ts">
import { ref } from 'vue'
import { useBatchImageStore } from '../store/batch-image.store'
import { ASPECT_RATIOS, IMAGE_SIZES, LANGUAGES } from '@shared/constants/models'
import DesignStyleSelector from './DesignStyleSelector.vue'

const store = useBatchImageStore()

const titleExpanded = ref(false)

async function selectOutputDir() {
  const dir = await window.api.file.selectDirectory()
  if (dir) {
    await window.api.settings.set('output.basePath', dir)
  }
}
</script>

<template>
  <div class="app-card p-8 relative overflow-hidden flex flex-col">
    <!-- 装饰光晕 -->
    <div class="absolute -top-20 -right-20 w-64 h-64 bg-brand-gold/5 rounded-full blur-[100px] pointer-events-none"></div>

    <!-- 卡片标题 -->
    <div class="flex items-center gap-4 mb-8">
      <div class="w-12 h-12 bg-ui-sidebar-bg rounded-lg flex items-center justify-center text-brand-gold border border-ui-border shadow-sm">
        <span class="material-symbols-outlined text-2xl">fact_check</span>
      </div>
      <h3 class="text-xl font-black text-ui-heading-blue">产品核心信息</h3>
    </div>

    <div class="space-y-6 flex-1">
      <!-- 产品图片上传区 -->
      <div>
        <label class="form-label">Visual Reference / 参考蓝图</label>
        <div
          class="group relative border border-ui-border bg-ui-sidebar-bg/30 rounded-xl h-40 flex flex-col items-center justify-center hover:border-brand-gold transition-all cursor-pointer overflow-hidden"
          @click="store.selectProductImages"
        >
          <template v-if="store.productImagePreviews.length === 0">
            <span class="material-symbols-outlined text-4xl text-ui-muted-blue mb-2 group-hover:text-brand-gold transition-all group-hover:scale-110">image_search</span>
            <p class="text-[10px] text-ui-muted-blue uppercase tracking-widest font-bold">Drop Asset Here</p>
          </template>
          <div v-else class="grid grid-cols-3 gap-2 p-3 w-full h-full">
            <div
              v-for="(preview, i) in store.productImagePreviews"
              :key="i"
              class="relative group/img"
            >
              <img :src="preview" class="w-full h-full object-cover rounded-lg" />
              <button
                class="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full text-xs opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center"
                @click.stop="store.removeImage(i)"
              >
                <span class="material-symbols-outlined text-xs">close</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 货号 -->
      <div>
        <label class="form-label">Product Identifier / 货号</label>
        <input
          v-model="store.productNumber"
          type="text"
          placeholder="EXECUTIVE_009_B"
          class="w-full rounded-lg px-4 py-3 text-sm outline-none transition-all"
          style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#F0EDEB;"
        />
      </div>

      <!-- 产品名称 -->
      <div>
        <label class="form-label">Product Name / 产品名称</label>
        <input
          v-model="store.productName"
          type="text"
          placeholder="输入产品名称"
          class="w-full rounded-lg px-4 py-3 text-sm outline-none transition-all"
          style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#F0EDEB;"
        />
      </div>

      <!-- 语种选择 -->
      <div>
        <label class="form-label">Localization / 目标语种</label>
        <select
          v-model="store.language"
          class="w-full rounded-lg px-4 py-3 text-sm outline-none"
          style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
        >
          <option v-for="lang in LANGUAGES" :key="lang.id" :value="lang.id">
            {{ lang.name }}
          </option>
        </select>
      </div>

      <!-- 设计风格二级联动选择器 -->
      <DesignStyleSelector
        v-model="store.designStyle"
        v-model:extra-categories="store.extraCategories"
      />

      <!-- 详细参数 -->
      <div>
        <label class="form-label">Parameters / 详细参数</label>
        <textarea
          v-model="store.productParams"
          rows="3"
          maxlength="500"
          placeholder="产品材质、尺寸、重量、核心卖点等"
          class="w-full rounded-lg px-4 py-3 text-sm resize-none outline-none"
          style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
        ></textarea>
        <p class="text-right text-[10px] text-ui-muted-blue mt-0.5">{{ store.productParams.length }} / 500</p>
      </div>

      <!-- 图片设置行 -->
      <div class="grid grid-cols-3 gap-4">
        <div>
          <label class="form-label">Ratio / 比例</label>
          <select
            v-model="store.aspectRatio"
            class="w-full rounded-lg px-3 py-3 text-sm outline-none"
            style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
          >
            <option v-for="r in ASPECT_RATIOS" :key="r" :value="r">{{ r }}</option>
          </select>
        </div>
        <div>
          <label class="form-label">Resolution</label>
          <select
            v-model="store.imageSize"
            class="w-full rounded-lg px-3 py-3 text-sm outline-none"
            style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
          >
            <option v-for="s in IMAGE_SIZES" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
        <div>
          <label class="form-label">Iterations</label>
          <div class="flex rounded-lg overflow-hidden" style="border:1px solid rgba(255,255,255,0.12); background:rgba(255,255,255,0.05);">
            <button
              class="px-3 hover:bg-ui-sidebar-bg text-ui-muted-blue hover:text-brand-gold transition-colors"
              @click="store.runCount = Math.max(1, store.runCount - 1)"
            >-</button>
            <input
              v-model.number="store.runCount"
              type="text"
              class="w-full border-none bg-transparent text-center font-black text-sm text-ui-heading-blue py-3 focus:ring-0 outline-none"
            />
            <button
              class="px-3 hover:bg-ui-sidebar-bg text-ui-muted-blue hover:text-brand-gold transition-colors"
              @click="store.runCount = Math.min(50, store.runCount + 1)"
            >+</button>
          </div>
        </div>
      </div>

      <!-- 随机风格开关 -->
      <div class="space-y-2">
        <label class="flex items-center gap-3 cursor-pointer">
          <input
            v-model="store.randomStyle"
            type="checkbox"
            class="w-4 h-4 rounded border-ui-border text-brand-gold focus:ring-brand-gold"
          />
          <span class="text-sm font-medium text-ui-deep-blue">随机设计风格</span>
          <span class="text-[10px] text-ui-muted-blue">（每次循环使用不同风格）</span>
        </label>
        <!-- 范围选择（仅在开启随机时显示） -->
        <div v-if="store.randomStyle" class="ml-7 flex items-center gap-4">
          <label class="flex items-center gap-1.5 text-xs cursor-pointer">
            <input
              v-model="store.randomStyleScope"
              type="radio"
              value="category"
              class="text-brand-gold focus:ring-brand-gold"
            />
            <span class="text-ui-muted-blue">当前类目随机</span>
          </label>
          <label class="flex items-center gap-1.5 text-xs cursor-pointer">
            <input
              v-model="store.randomStyleScope"
              type="radio"
              value="all"
              class="text-brand-gold focus:ring-brand-gold"
            />
            <span class="text-ui-muted-blue">全部类目随机</span>
          </label>
        </div>
      </div>

      <!-- 标题配置折叠面板 -->
      <div class="border border-ui-border rounded-xl overflow-hidden">
        <button
          class="w-full flex items-center justify-between px-5 py-4 text-sm font-bold text-ui-heading-blue hover:bg-ui-hover-bg transition-colors"
          @click="titleExpanded = !titleExpanded"
        >
          <span class="flex items-center gap-2">
            <span class="material-symbols-outlined text-lg text-brand-gold">title</span>
            标题生成配置
          </span>
          <span class="material-symbols-outlined text-lg transition-transform" :class="{ 'rotate-180': titleExpanded }">
            expand_more
          </span>
        </button>
        <div v-show="titleExpanded" class="px-5 pb-5 space-y-4 border-t border-ui-border">
          <div class="grid grid-cols-2 gap-4 mt-4">
            <div>
              <label class="form-label">Platform</label>
              <input
                v-model="store.titleConfig.platform"
                type="text"
                placeholder="如 Amazon"
                class="w-full rounded-lg px-3 py-2 text-sm outline-none"
              style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
              />
            </div>
            <div>
              <label class="form-label">Region</label>
              <input
                v-model="store.titleConfig.region"
                type="text"
                placeholder="如 北美"
                class="w-full rounded-lg px-3 py-2 text-sm outline-none"
              style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
              />
            </div>
            <div>
              <label class="form-label">Count</label>
              <input
                v-model.number="store.titleConfig.titleCount"
                type="number"
                min="1"
                max="50"
                class="w-full rounded-lg px-3 py-2 text-sm outline-none"
              style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
              />
            </div>
            <div>
              <label class="form-label">Char Limit</label>
              <input
                v-model.number="store.titleConfig.titleCharLimit"
                type="number"
                min="50"
                max="500"
                class="w-full rounded-lg px-3 py-2 text-sm outline-none"
              style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- 保存路径 -->
      <div>
        <button
          class="flex items-center gap-2 text-sm text-ui-muted-blue hover:text-ui-heading-blue transition-colors"
          @click="selectOutputDir"
        >
          <span class="material-symbols-outlined text-lg">folder_open</span>
          选择保存路径
        </button>
      </div>
    </div>
  </div>
</template>
