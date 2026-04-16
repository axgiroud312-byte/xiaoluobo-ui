import { ConfigStore } from '../config-store/store'
import type { TaskConfig, TaskTemplate } from '@shared/types/task.types'

// 保存模板时排除的字段（每次任务不同）
const EXCLUDED_FIELDS = ['productNumber', 'productName', 'productImages', 'selectedGroupIds']

export class TemplateStore {
  private configStore: ConfigStore

  constructor(configStore: ConfigStore) {
    this.configStore = configStore
  }

  save(name: string, config: Partial<TaskConfig>): string {
    const templates = this.configStore.getTemplates()

    // 排除每次不同的字段
    const cleanConfig = { ...config }
    for (const key of EXCLUDED_FIELDS) {
      delete (cleanConfig as Record<string, unknown>)[key]
    }

    const template: TaskTemplate = {
      id: crypto.randomUUID(),
      name,
      createdAt: Date.now(),
      config: cleanConfig
    }

    templates.push(template)

    // 最多保存50个模板
    if (templates.length > 50) {
      templates.shift()
    }

    this.configStore.setTemplates(templates)
    return template.id
  }

  list(): TaskTemplate[] {
    return this.configStore.getTemplates()
  }

  load(id: string): Partial<TaskConfig> | null {
    const templates = this.configStore.getTemplates()
    const template = templates.find(t => t.id === id)
    return template?.config ?? null
  }

  delete(id: string): void {
    const templates = this.configStore.getTemplates().filter(t => t.id !== id)
    this.configStore.setTemplates(templates)
  }
}
