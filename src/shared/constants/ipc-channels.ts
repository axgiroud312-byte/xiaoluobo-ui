// IPC 频道名常量，前后端共用，避免硬编码字符串

export const IPC = {
  // 任务操作
  TASK_CREATE: 'task:create',
  TASK_RUN_ALL: 'task:run-all',
  TASK_PAUSE: 'task:pause',
  TASK_RESUME: 'task:resume',
  TASK_CANCEL: 'task:cancel',
  TASK_REMOVE: 'task:remove',
  TASK_GET_LIST: 'task:get-list',
  TASK_TRIAL_GENERATE: 'task:trial-generate',
  TASK_ESTIMATE_COST: 'task:estimate-cost',
  TASK_HAS_CHECKPOINT: 'task:has-checkpoint',
  TASK_CLEAR_CHECKPOINT: 'task:clear-checkpoint',

  // 任务事件（主进程→渲染进程）
  TASK_PROGRESS: 'task:progress',
  TASK_COMPLETE: 'task:complete',
  TASK_ERROR: 'task:error',
  TASK_MODEL_SWITCHED: 'task:model-switched',

  // 提示词
  PROMPT_GENERATE: 'prompt:generate',
  PROMPT_GROUPS_READY: 'prompt:groups-ready',
  PROMPT_SELECT_GROUPS: 'prompt:select-groups',

  // 设置
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  SETTINGS_GET_ALL: 'settings:get-all',

  // 文件操作
  FILE_SELECT_DIRECTORY: 'file:select-directory',
  FILE_SELECT_IMAGES: 'file:select-images',
  FILE_READ_IMAGE_BASE64: 'file:read-image-base64',
  FILE_OPEN_IN_EXPLORER: 'file:open-in-explorer',

  // 配置模板
  TEMPLATE_SAVE: 'template:save',
  TEMPLATE_LIST: 'template:list',
  TEMPLATE_LOAD: 'template:load',
  TEMPLATE_DELETE: 'template:delete',

  // API 代理
  TASK_IMAGE_SAVED: 'task:image-saved',
  API_CHECK_BALANCE: 'api:check-balance',
  API_CHECK_ACCOUNT_BALANCE: 'api:check-account-balance',
  API_CHECK_MODEL_STATUS: 'api:check-model-status',
  API_PING_MODELS: 'api:ping-models'
} as const
