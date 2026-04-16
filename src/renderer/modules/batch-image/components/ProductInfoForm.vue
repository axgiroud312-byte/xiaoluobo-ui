<script setup lang="ts">
import { ref } from 'vue'
import { useBatchImageStore } from '../store/batch-image.store'
import { ASPECT_RATIOS, IMAGE_SIZES, LANGUAGES } from '@shared/constants/models'
import DesignStyleSelector from './DesignStyleSelector.vue'

const store = useBatchImageStore()

// 标题配置面板展开/收起
const titleExpanded = ref(false)

// 选择保存目录
async function selectOutputDir() {
  const dir = await window.api.file.selectDirectory()
  if (dir) {
    await window.api.settings.set('output.basePath', dir)
  }
}
</script>

<template>
  <div class="bg-white border border-ui-border rounded-xl p-5 space-y-5">
    <h2 class="font-serif font-bold text-lg text-ui-heading-blue flex items-center gap-2">
      <span class="material-symbols-outlined text-brand-gold">inventory_2</span>
      产品核心信息
    </h2>

    <!-- 产品图片上传区 -->
    <div>
      <label class="text-xs text-ui-muted-blue block mb-1.5">参考图片</label>
      <div
        class="border-2 border-dashed border-ui-border rounded-xl p-4 text-center cursor-pointer hover:border-brand-gold hover:bg-brand-gold-light transition-all"
        @click="store.selectProductImages"
      >
        <div v-if="store.productImagePreviews.length === 0">
          <span class="material-symbols-outlined text-4xl text-ui-border">cloud_upload</span>
          <p class="text-sm text-ui-muted-blue mt-2">点击上传产品图片</p>
          <p class="text-xs text-ui-border mt-1">支持 PNG、JPG、WebP</p>
        </div>
        <div v-else class="grid grid-cols-3 gap-2">
          <div
            v-for="(preview, i) in store.productImagePreviews"
            :key="i"
            class="relative group"
          >
            <img :src="preview" class="w-full h-20 object-cover rounded-lg" />
            <button
              class="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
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
      <label class="text-xs text-ui-muted-blue block mb-1.5">货号</label>
      <input
        v-model="store.productNumber"
        type="text"
        placeholder="输入产品货号"
        class="w-full border border-ui-border rounded-lg px-3 py-2 text-sm focus:border-brand-gold focus:ring-1 focus:ring-brand-gold outline-none"
      />
    </div>

    <!-- 产品名称 -->
    <div>
      <label class="text-xs text-ui-muted-blue block mb-1.5">产品名称</label>
      <input
        v-model="store.productName"
        type="text"
        placeholder="输入产品名称"
        class="w-full border border-ui-border rounded-lg px-3 py-2 text-sm focus:border-brand-gold focus:ring-1 focus:ring-brand-gold outline-none"
      />
    </div>

    <!-- 语种选择 -->
    <div>
      <label class="text-xs text-ui-muted-blue block mb-1.5">目标语种</label>
      <select
        v-model="store.language"
        class="w-full bg-white border border-ui-border rounded-lg px-3 py-2 text-sm focus:border-brand-gold focus:ring-1 focus:ring-brand-gold outline-none"
      >
        <option v-for="lang in LANGUAGES" :key="lang.id" :value="lang.id">
          {{ lang.name }}
        </option>
      </select>
    </div>

    <!-- 设计风格二级联动选择器 -->
    <DesignStyleSelector v-model="store.designStyle" />

    <!-- 详细参数 -->
    <div>
      <label class="text-xs text-ui-muted-blue block mb-1.5">详细参数</label>
      <textarea
        v-model="store.productParams"
        rows="3"
        maxlength="500"
        placeholder="产品材质、尺寸、重量、核心卖点等"
        class="w-full border border-ui-border rounded-lg px-3 py-2 text-sm resize-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold outline-none"
      ></textarea>
      <p class="text-right text-xs text-ui-border mt-0.5">{{ store.productParams.length }} / 500</p>
    </div>

    <!-- 图片设置行 -->
    <div class="grid grid-cols-3 gap-3">
      <div>
        <label class="text-xs text-ui-muted-blue block mb-1.5">比例</label>
        <select
          v-model="store.aspectRatio"
          class="w-full bg-white border border-ui-border rounded-lg px-2 py-2 text-sm focus:border-brand-gold outline-none"
        >
          <option v-for="r in ASPECT_RATIOS" :key="r" :value="r">{{ r }}</option>
        </select>
      </div>
      <div>
        <label class="text-xs text-ui-muted-blue block mb-1.5">分辨率</label>
        <select
          v-model="store.imageSize"
          class="w-full bg-white border border-ui-border rounded-lg px-2 py-2 text-sm focus:border-brand-gold outline-none"
        >
          <option v-for="s in IMAGE_SIZES" :key="s" :value="s">{{ s }}</option>
        </select>
      </div>
      <div>
        <label class="text-xs text-ui-muted-blue block mb-1.5">循环次数</label>
        <input
          v-model.number="store.runCount"
          type="number"
          min="1"
          max="50"
          class="w-full border border-ui-border rounded-lg px-2 py-2 text-sm focus:border-brand-gold outline-none"
        />
      </div>
    </div>

    <!-- 随机风格开关 -->
    <label class="flex items-center gap-2 cursor-pointer">
      <input
        v-model="store.randomStyle"
        type="checkbox"
        class="w-4 h-4 rounded border-ui-border text-brand-gold focus:ring-brand-gold"
      />
      <span class="text-sm text-ui-deep-blue">随机设计风格</span>
      <span class="text-xs text-ui-muted-blue">（每次循环使用不同风格）</span>
    </label>

    <!-- 标题配置折叠面板 -->
    <div class="border border-ui-border rounded-lg overflow-hidden">
      <button
        class="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-ui-heading-blue hover:bg-ui-hover-bg transition-colors"
        @click="titleExpanded = !titleExpanded"
      >
        <span class="flex items-center gap-2">
          <span class="material-symbols-outlined text-lg">title</span>
          标题生成配置
        </span>
        <span class="material-symbols-outlined text-lg transition-transform" :class="{ 'rotate-180': titleExpanded }">
          expand_more
        </span>
      </button>
      <div v-show="titleExpanded" class="px-4 pb-4 space-y-3 border-t border-ui-border">
        <div class="grid grid-cols-2 gap-3 mt-3">
          <div>
            <label class="text-xs text-ui-muted-blue block mb-1">电商平台</label>
            <input
              v-model="store.titleConfig.platform"
              type="text"
              placeholder="如 Amazon"
              class="w-full border border-ui-border rounded-lg px-2 py-1.5 text-sm focus:border-brand-gold outline-none"
            />
          </div>
          <div>
            <label class="text-xs text-ui-muted-blue block mb-1">受众地区</label>
            <input
              v-model="store.titleConfig.region"
              type="text"
              placeholder="如 北美"
              class="w-full border border-ui-border rounded-lg px-2 py-1.5 text-sm focus:border-brand-gold outline-none"
            />
          </div>
          <div>
            <label class="text-xs text-ui-muted-blue block mb-1">标题数量</label>
            <input
              v-model.number="store.titleConfig.titleCount"
              type="number"
              min="1"
              max="50"
              class="w-full border border-ui-border rounded-lg px-2 py-1.5 text-sm focus:border-brand-gold outline-none"
            />
          </div>
          <div>
            <label class="text-xs text-ui-muted-blue block mb-1">字符数上限</label>
            <input
              v-model.number="store.titleConfig.titleCharLimit"
              type="number"
              min="50"
              max="500"
              class="w-full border border-ui-border rounded-lg px-2 py-1.5 text-sm focus:border-brand-gold outline-none"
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
</template>
