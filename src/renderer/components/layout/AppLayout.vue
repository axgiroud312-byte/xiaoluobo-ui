<script setup lang="ts">
import AppNavbar from './AppNavbar.vue'
import AppSidebar from './AppSidebar.vue'
</script>

<template>
  <div class="h-screen flex flex-col overflow-hidden bg-white">
    <!-- 顶部导航栏 -->
    <AppNavbar />

    <div class="flex flex-1 overflow-hidden">
      <!-- 左侧边栏 -->
      <AppSidebar />

      <!-- 主内容区 -->
      <main class="flex-1 overflow-y-auto bg-white px-12 py-10">
        <router-view />
      </main>
    </div>
  </div>
</template>
