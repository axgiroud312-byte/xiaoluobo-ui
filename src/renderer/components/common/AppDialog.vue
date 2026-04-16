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
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div v-if="open" class="fixed inset-0 z-[9000] flex items-center justify-center p-4" @click.self="emit('close')">
        <!-- 遮罩 -->
        <div class="absolute inset-0 bg-ui-deep-blue/40 backdrop-blur-sm"></div>

        <!-- 弹窗内容 -->
        <div
          class="relative bg-white rounded-2xl shadow-card-hover border border-ui-border overflow-hidden"
          :class="width ?? 'w-full max-w-md'"
        >
          <!-- 标题栏 -->
          <div v-if="title" class="flex items-center justify-between px-7 pt-6 pb-4">
            <h2 class="text-lg font-black text-ui-heading-blue">{{ title }}</h2>
            <button
              class="w-8 h-8 rounded-lg flex items-center justify-center text-ui-muted-blue hover:bg-ui-sidebar-bg hover:text-ui-heading-blue transition-all"
              @click="emit('close')"
            >
              <span class="material-symbols-outlined text-lg">close</span>
            </button>
          </div>

          <!-- 内容 -->
          <div class="px-7 pb-7">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
