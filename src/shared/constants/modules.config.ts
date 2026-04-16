// 模块注册中心——新增模块只需在此添加一条记录

export interface ModuleDefinition {
  id: string
  name: string
  icon: string
  route: string
  enabled: boolean
  order: number
  component: () => Promise<any>
}

export const modules: ModuleDefinition[] = [
  {
    id: 'batch-image',
    name: '自动化流程',
    icon: 'auto_awesome',
    route: '/batch-image',
    enabled: true,
    order: 1,
    component: () => import('@renderer/modules/batch-image/BatchImageView.vue')
  },
  {
    id: 'auto-collect',
    name: '自动采集',
    icon: 'cloud_download',
    route: '/auto-collect',
    enabled: false,
    order: 2,
    component: () => import('@renderer/modules/auto-collect/AutoCollectView.vue')
  },
  {
    id: 'auto-list',
    name: '自动上架',
    icon: 'publish',
    route: '/auto-list',
    enabled: false,
    order: 3,
    component: () => import('@renderer/modules/auto-list/AutoListView.vue')
  },
  {
    id: 'material-assets',
    name: '素材资产',
    icon: 'perm_media',
    route: '/material-assets',
    enabled: false,
    order: 4,
    component: () => import('@renderer/modules/material-assets/MaterialAssetsView.vue')
  },
  {
    id: 'operation-history',
    name: '操作历史',
    icon: 'history',
    route: '/operation-history',
    enabled: false,
    order: 5,
    component: () => import('@renderer/modules/operation-history/OperationHistoryView.vue')
  },
  {
    id: 'settings',
    name: '系统设置',
    icon: 'settings',
    route: '/settings',
    enabled: true,
    order: 99,
    component: () => import('@renderer/modules/settings/SettingsView.vue')
  }
]
