import { createRouter, createMemoryHistory } from 'vue-router'
import { modules } from '@shared/constants/modules.config'

// 占位页组件（未启用的模块）
const PlaceholderView = () => import('@renderer/components/common/PlaceholderView.vue')

// 根据模块注册中心自动生成路由
const routes = modules
  .sort((a, b) => a.order - b.order)
  .map((mod) => ({
    path: mod.route,
    name: mod.id,
    component: mod.enabled ? mod.component : PlaceholderView,
    meta: {
      title: mod.name,
      icon: mod.icon,
      enabled: mod.enabled
    }
  }))

// 默认重定向到第一个启用的模块
const firstEnabled = modules.find((m) => m.enabled)
if (firstEnabled) {
  routes.unshift({
    path: '/',
    name: 'home',
    component: firstEnabled.component,
    meta: { title: firstEnabled.name, icon: firstEnabled.icon, enabled: true }
  })
}

const router = createRouter({
  // Electron 用 memory history（不需要URL）
  history: createMemoryHistory(),
  routes
})

export default router
