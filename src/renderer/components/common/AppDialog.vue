<script setup lang="ts">
defineProps<{
  open: boolean
  title?: string
  width?: string
}>()

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      leave-active-class="transition duration-150 ease-in"
      enter-from-class="opacity-0 scale-95"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="open"
        class="fixed inset-0 z-[9000] flex items-center justify-center p-4"
        @click.self="emit('close')"
      >
        <!-- 遮罩 -->
        <div
          class="absolute inset-0 backdrop-blur-md"
          style="background: rgba(0, 0, 0, 0.72);"
          @click="emit('close')"
        ></div>

        <!-- 弹窗主体 -->
        <div
          class="relative rounded-2xl overflow-hidden"
          :class="width ?? 'w-full max-w-md'"
          style="
            background: #242A3A;
            border: 1px solid rgba(255, 255, 255, 0.12);
            box-shadow: 0 24px 64px rgba(0,0,0,0.70), 0 0 0 1px rgba(255,255,255,0.05);
          "
        >
          <!-- 顶部微金线 -->
          <div
            class="absolute inset-x-0 top-0 h-px pointer-events-none"
            style="background: linear-gradient(to right, transparent, rgba(201,168,76,0.5), transparent);"
          ></div>

          <!-- 标题栏 -->
          <div v-if="title" class="flex items-center justify-between px-7 pt-6 pb-4">
            <h2
              class="text-base font-black"
              style="color:#F0EDEB; font-family:'Noto Serif SC',serif; letter-spacing:-0.01em;"
            >{{ title }}</h2>
            <button
              class="w-8 h-8 rounded-lg flex items-center justify-center transition-all"
              style="color:#7A85A0;"
              @mouseenter="(e: MouseEvent) => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.08)'; (e.currentTarget as HTMLElement).style.color = '#E8ECF4' }"
              @mouseleave="(e: MouseEvent) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = '#7A85A0' }"
              @click="emit('close')"
            >
              <span class="material-symbols-outlined text-lg">close</span>
            </button>
          </div>

          <!-- 内容插槽 -->
          <div class="px-7 pb-7">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
