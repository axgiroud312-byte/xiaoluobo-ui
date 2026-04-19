<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useBatchImageStore } from '../store/batch-image.store'

const store = useBatchImageStore()

// ── 按文件夹分组 ──
interface FolderGroup {
  folderPath: string
  folderName: string
  images: Array<{ path: string; name: string }>
}

const folders = computed<FolderGroup[]>(() => {
  const map = new Map<string, FolderGroup>()
  for (const img of store.generatedImages) {
    const lastSlash = img.path.lastIndexOf('/')
    const folderPath = img.path.substring(0, lastSlash)
    const folderName = folderPath.substring(folderPath.lastIndexOf('/') + 1)
    if (!map.has(folderPath)) {
      map.set(folderPath, { folderPath, folderName, images: [] })
    }
    map.get(folderPath)!.images.push(img)
  }
  return Array.from(map.values())
})

// ── 当前打开的文件夹 ──
const activeFolder = ref<FolderGroup | null>(null)

function openFolder(folder: FolderGroup) {
  activeFolder.value = folder
  lightboxIdx.value = null
}

function closeFolder() {
  activeFolder.value = null
  lightboxIdx.value = null
}

function openInExplorer(path: string) {
  window.api.file.openInExplorer(path)
}

// ── 灯箱 ──
const lightboxIdx = ref<number | null>(null)

function openLightbox(idx: number) {
  lightboxIdx.value = idx
}

function closeLightbox() {
  lightboxIdx.value = null
}

function prevImage() {
  if (lightboxIdx.value === null || !activeFolder.value) return
  const len = activeFolder.value.images.length
  lightboxIdx.value = (lightboxIdx.value - 1 + len) % len
}

function nextImage() {
  if (lightboxIdx.value === null || !activeFolder.value) return
  lightboxIdx.value = (lightboxIdx.value + 1) % activeFolder.value.images.length
}

function onKeydown(e: KeyboardEvent) {
  if (lightboxIdx.value === null) return
  if (e.key === 'ArrowLeft') prevImage()
  else if (e.key === 'ArrowRight') nextImage()
  else if (e.key === 'Escape') closeLightbox()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))

function safeUrl(path: string) {
  return 'safe-file://' + encodeURI(path)
}
</script>

<template>
  <section class="app-card overflow-hidden">
    <!-- ── 标题栏 ── -->
    <div class="flex items-center justify-between px-8 py-5 border-b border-ui-border">
      <div class="flex items-center gap-4">
        <div class="w-10 h-10 bg-brand-gold/10 border border-brand-gold/30 rounded-lg flex items-center justify-center">
          <span class="material-symbols-outlined text-xl text-brand-gold">gallery_thumbnail</span>
        </div>
        <div>
          <h3 class="text-sm font-black text-ui-heading-blue">预览档案馆</h3>
          <!-- 面包屑 -->
          <div class="flex items-center gap-1 text-[10px] text-ui-muted-blue mt-0.5">
            <button
              class="hover:text-brand-gold transition-colors"
              :class="activeFolder ? 'cursor-pointer' : 'cursor-default'"
              @click="closeFolder"
            >所有文件夹</button>
            <template v-if="activeFolder">
              <span class="material-symbols-outlined text-xs">chevron_right</span>
              <span class="text-ui-deep-blue font-bold">{{ activeFolder.folderName }}</span>
              <span class="ml-1 text-ui-muted-blue">· {{ activeFolder.images.length }} 张</span>
            </template>
            <template v-else-if="folders.length > 0">
              <span class="ml-1">· {{ folders.length }} 个批次</span>
            </template>
          </div>
        </div>
      </div>

      <!-- 右侧操作 -->
      <div class="flex items-center gap-2">
        <button
          v-if="activeFolder"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-ui-muted-blue hover:text-ui-heading-blue transition-all"
          style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08);"
          @click="openInExplorer(activeFolder.folderPath)"
        >
          <span class="material-symbols-outlined text-sm">open_in_new</span>
          打开文件夹
        </button>
        <button
          v-if="activeFolder"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-ui-muted-blue hover:text-ui-heading-blue transition-all"
          style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08);"
          @click="closeFolder"
        >
          <span class="material-symbols-outlined text-sm">arrow_back</span>
          返回
        </button>
      </div>
    </div>

    <!-- ── 文件夹列表 ── -->
    <div v-if="!activeFolder" class="p-6">
      <!-- 有数据 -->
      <div v-if="folders.length > 0" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        <div
          v-for="folder in folders"
          :key="folder.folderPath"
          class="group cursor-pointer"
          @click="openFolder(folder)"
        >
          <!-- 封面图 -->
          <div
            class="aspect-square rounded-xl overflow-hidden relative border transition-all duration-300"
            style="border-color:rgba(255,255,255,0.08);"
            :style="{ 'box-shadow': 'none' }"
            @mouseover="($el as HTMLElement).style.borderColor='rgba(201,168,76,0.45)'"
            @mouseleave="($el as HTMLElement).style.borderColor='rgba(255,255,255,0.08)'"
          >
            <!-- 封面图（第一张）-->
            <img
              :src="safeUrl(folder.images[0].path)"
              :alt="folder.folderName"
              class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <!-- 渐变遮罩 -->
            <div class="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent"></div>

            <!-- 图片数量 badge -->
            <div
              class="absolute top-2 right-2 text-[10px] font-black px-2 py-0.5 rounded-full"
              style="background:rgba(0,0,0,0.55); color:#C9A84C; border:1px solid rgba(201,168,76,0.30);"
            >
              {{ folder.images.length }} 张
            </div>

            <!-- 文件夹名（底部） -->
            <div class="absolute bottom-0 left-0 right-0 px-3 py-2.5">
              <p class="text-xs font-black text-white truncate">{{ folder.folderName }}</p>
            </div>

            <!-- 悬停放大图标 -->
            <div class="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <div
                class="w-10 h-10 rounded-full flex items-center justify-center"
                style="background:rgba(201,168,76,0.20); border:1px solid rgba(201,168,76,0.50);"
              >
                <span class="material-symbols-outlined text-brand-gold">folder_open</span>
              </div>
            </div>
          </div>

          <!-- 文件夹名标签 -->
          <div class="flex items-center gap-1.5 px-1 mt-2">
            <span class="material-symbols-outlined text-sm text-brand-gold">folder</span>
            <span class="text-[11px] font-bold text-ui-muted-blue group-hover:text-ui-deep-blue transition-colors truncate">
              {{ folder.folderName }}
            </span>
          </div>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-else class="py-16 flex flex-col items-center gap-4">
        <div
          class="w-16 h-16 rounded-2xl flex items-center justify-center"
          style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08);"
        >
          <span class="material-symbols-outlined text-3xl text-ui-muted-blue">gallery_thumbnail</span>
        </div>
        <div class="text-center">
          <p class="text-sm font-bold text-ui-muted-blue">暂无生成结果</p>
          <p class="text-xs text-ui-muted-blue/60 mt-1">运行任务后，图片将按批次归档显示</p>
        </div>
      </div>
    </div>

    <!-- ── 文件夹内部：图片网格 ── -->
    <div v-else class="p-6">
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        <div
          v-for="(img, idx) in activeFolder.images"
          :key="img.path"
          class="group cursor-pointer"
          @click="openLightbox(idx)"
        >
          <div
            class="aspect-square rounded-lg overflow-hidden relative border transition-all duration-200"
            style="border-color:rgba(255,255,255,0.08);"
            @mouseover="($el as HTMLElement).style.borderColor='rgba(201,168,76,0.45)'"
            @mouseleave="($el as HTMLElement).style.borderColor='rgba(255,255,255,0.08)'"
          >
            <img
              :src="safeUrl(img.path)"
              :alt="img.name"
              class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <!-- 序号 -->
            <div
              class="absolute top-1.5 left-1.5 text-[9px] font-black px-1.5 py-0.5 rounded"
              style="background:rgba(0,0,0,0.55); color:#C9A84C;"
            >{{ String(idx + 1).padStart(2, '0') }}</div>
            <!-- 悬停放大图标 -->
            <div class="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
              <span class="material-symbols-outlined text-2xl text-white">zoom_in</span>
            </div>
          </div>
          <p class="text-[10px] text-ui-muted-blue mt-1.5 truncate px-0.5 group-hover:text-ui-deep-blue transition-colors">{{ img.name }}</p>
        </div>
      </div>
    </div>

    <!-- ── 灯箱 ── -->
    <Teleport to="body">
      <Transition name="lightbox">
        <div
          v-if="lightboxIdx !== null && activeFolder"
          class="fixed inset-0 z-50 flex items-center justify-center"
          style="background:rgba(0,0,0,0.88); backdrop-filter:blur(8px);"
          @click.self="closeLightbox"
        >
          <!-- 关闭 -->
          <button
            class="absolute top-5 right-5 w-9 h-9 rounded-full flex items-center justify-center transition-all text-white/60 hover:text-white"
            style="background:rgba(255,255,255,0.08);"
            @click="closeLightbox"
          >
            <span class="material-symbols-outlined text-xl">close</span>
          </button>

          <!-- 左箭头 -->
          <button
            class="absolute left-5 w-11 h-11 rounded-full flex items-center justify-center transition-all"
            style="background:rgba(255,255,255,0.08); color:rgba(255,255,255,0.7);"
            @click="prevImage"
          >
            <span class="material-symbols-outlined text-2xl">chevron_left</span>
          </button>

          <!-- 图片主体 -->
          <div class="flex flex-col items-center gap-4 px-20 max-w-5xl w-full">
            <img
              :src="safeUrl(activeFolder.images[lightboxIdx].path)"
              :alt="activeFolder.images[lightboxIdx].name"
              class="max-h-[75vh] max-w-full rounded-xl object-contain shadow-2xl"
              style="box-shadow: 0 0 80px rgba(0,0,0,0.8);"
            />
            <!-- 底部信息 -->
            <div class="flex items-center gap-4">
              <span class="text-xs text-white/50">{{ activeFolder.images[lightboxIdx].name }}</span>
              <span
                class="text-xs font-black px-3 py-1 rounded-full"
                style="background:rgba(201,168,76,0.15); color:#C9A84C; border:1px solid rgba(201,168,76,0.25);"
              >
                {{ lightboxIdx + 1 }} / {{ activeFolder.images.length }}
              </span>
              <button
                class="flex items-center gap-1 text-xs text-white/40 hover:text-white/80 transition-colors"
                @click="openInExplorer(activeFolder.folderPath)"
              >
                <span class="material-symbols-outlined text-sm">open_in_new</span>
                打开文件夹
              </button>
            </div>

            <!-- 缩略图条 -->
            <div class="flex gap-2 overflow-x-auto max-w-full pb-1 px-2">
              <div
                v-for="(img, idx) in activeFolder.images"
                :key="img.path"
                class="shrink-0 w-14 h-14 rounded-lg overflow-hidden cursor-pointer transition-all border-2"
                :style="idx === lightboxIdx
                  ? 'border-color:#C9A84C; opacity:1;'
                  : 'border-color:transparent; opacity:0.5;'"
                @click="lightboxIdx = idx"
              >
                <img :src="safeUrl(img.path)" class="w-full h-full object-cover" />
              </div>
            </div>
          </div>

          <!-- 右箭头 -->
          <button
            class="absolute right-5 w-11 h-11 rounded-full flex items-center justify-center transition-all"
            style="background:rgba(255,255,255,0.08); color:rgba(255,255,255,0.7);"
            @click="nextImage"
          >
            <span class="material-symbols-outlined text-2xl">chevron_right</span>
          </button>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>

<style scoped>
.lightbox-enter-active,
.lightbox-leave-active {
  transition: opacity 0.2s ease;
}
.lightbox-enter-from,
.lightbox-leave-to {
  opacity: 0;
}
</style>
