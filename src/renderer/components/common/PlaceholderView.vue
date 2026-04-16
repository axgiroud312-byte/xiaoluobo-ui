<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()
const title = route.meta.title as string
const icon = route.meta.icon as string
</script>

<template>
  <div class="flex flex-col items-center justify-center h-full text-ui-muted-blue">
    <span class="material-symbols-outlined text-7xl mb-4 text-ui-border">{{ icon }}</span>
    <h2 class="text-2xl font-serif font-semibold mb-2 text-ui-heading-blue">{{ title }}</h2>
    <p class="text-base">即将推出，敬请期待</p>
  </div>
</template>
