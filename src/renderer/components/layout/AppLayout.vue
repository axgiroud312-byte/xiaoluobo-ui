<script setup lang="ts">
import AppNavbar from './AppNavbar.vue'
import AppSidebar from './AppSidebar.vue'
import AppToast from '../common/AppToast.vue'
</script>

<template>
  <div class="h-screen flex flex-col overflow-hidden bg-white">
    <AppNavbar />

    <div class="flex flex-1 overflow-hidden">
      <AppSidebar />

      <main class="flex-1 overflow-y-auto bg-white px-12 py-10">
        <router-view />
      </main>
    </div>

    <!-- 全局 Toast 通知 -->
    <AppToast />
  </div>
</template>
