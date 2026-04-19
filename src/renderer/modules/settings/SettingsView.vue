<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type { AppSettings } from '@shared/types/settings.types'
import { IMAGE_MODEL_CHAIN, TEXT_MODEL_CHAIN, VISION_MODEL_CHAIN, ASPECT_RATIOS, IMAGE_SIZES } from '@shared/constants/models'
import { useUiStore } from '@renderer/stores/ui.store'
import AppDialog from '@renderer/components/common/AppDialog.vue'
import type { CustomPromptTemplate } from '@shared/types/task.types'

const ui = useUiStore()

// 表单状态
const settings = ref<AppSettings | null>(null)
const loading = ref(true)
const saving = ref(false)
const saveSuccess = ref(false)

// 密钥显示控制
const showGrasiKey = ref(false)
const showDashscopeKey = ref(false)

// 余额查询
const grasiBalance = ref<number | null>(null)
const checkingBalance = ref(false)
// 账户总余额查询
const grasiAccountBalance = ref<number | null>(null)
const checkingAccountBalance = ref(false)
const showGrasiToken = ref(false)

// 阿里云模型连通性检测
type PingResult = { model: string; kind: 'text' | 'vision'; ok: boolean; latencyMs: number; error?: string }
const pingResults = ref<PingResult[] | null>(null)
const pinging = ref(false)
async function pingAllModels() {
  pinging.value = true
  pingResults.value = null
  try {
    pingResults.value = await window.api.api.pingModels()
  } catch (e) {
    ui.error(e instanceof Error ? e.message : '检测失败')
  } finally {
    pinging.value = false
  }
}

// 保存单个设置项
async function saveSetting(key: string, value: unknown) {
  saving.value = true
  try {
    await window.api.settings.set(key, value)
    ui.success('设置已保存')
  } catch (e) {
    ui.error('保存失败')
  } finally {
    saving.value = false
  }
}

// 选择输出目录
async function selectOutputDir() {
  const dir = await window.api.file.selectDirectory()
  if (dir && settings.value) {
    settings.value.output.basePath = dir
    await saveSetting('output.basePath', dir)
  }
}

// 打开输出目录
async function openOutputDir() {
  if (settings.value?.output.basePath) {
    await window.api.file.openInExplorer(settings.value.output.basePath)
  }
}

// 查询 GRASI 余额
async function checkBalance() {
  if (!settings.value) return
  checkingBalance.value = true
  try {
    // 先把当前输入框里的密钥写入后端，避免 @change 异步保存和点击按钮抢跑
    await window.api.settings.set('apiKeys.grasi', settings.value.apiKeys.grasi)
    grasiBalance.value = await window.api.api.checkBalance('grasi')
  } catch (e) {
    grasiBalance.value = -1
    ui.error(e instanceof Error ? e.message : '查询失败')
  } finally {
    checkingBalance.value = false
  }
}

// 查询 GRASI 账户总余额（用 token）
async function checkAccountBalance() {
  if (!settings.value) return
  checkingAccountBalance.value = true
  try {
    await window.api.settings.set('apiKeys.grasiToken', settings.value.apiKeys.grasiToken || '')
    grasiAccountBalance.value = await window.api.api.checkAccountBalance()
  } catch (e) {
    grasiAccountBalance.value = -1
    ui.error(e instanceof Error ? e.message : '查询失败')
  } finally {
    checkingAccountBalance.value = false
  }
}

// 掩码显示密钥
function maskKey(key: string): string {
  if (!key) return ''
  if (key.length <= 8) return '••••••••'
  return key.slice(0, 4) + '••••••••' + key.slice(-4)
}

// ── 提示词模板管理器 ──

// 系统内置模板元数据
const SYSTEM_TEMPLATES = [
  { id: 'en',    name: '英语 · 图片提示词',   description: '用于生成英语地区电商图片的 AI 提示词' },
  { id: 'ru',    name: '俄语 · 图片提示词',   description: '用于生成俄语地区电商图片的 AI 提示词' },
  { id: 'es',    name: '西班牙语 · 图片提示词', description: '用于生成西班牙语地区电商图片的 AI 提示词' },
  { id: 'title', name: '标题生成模板',        description: '生成产品上架标题，支持 {{PRODUCT_NAME}} 等变量' }
]

// 当前选中的模板（{ id, type: 'system'|'custom' }）
const activeTemplateId = ref<string | null>(null)
const activeTemplateType = ref<'system' | 'custom'>('system')
const editorContent = ref('')
const editorLoading = ref(false)
const editorSaving = ref(false)

// 自定义模板列表
const customTemplates = ref<CustomPromptTemplate[]>([])

// 新建模板弹窗
const showAddDialog = ref(false)
const newTemplateName = ref('')
const addingTemplate = ref(false)

// 加载自定义模板列表
async function loadCustomTemplates() {
  customTemplates.value = await window.api.promptTemplate.listCustom()
}

// 点击模板条目
async function selectTemplate(id: string, type: 'system' | 'custom') {
  activeTemplateId.value = id
  activeTemplateType.value = type
  editorLoading.value = true
  try {
    if (type === 'system') {
      editorContent.value = await window.api.promptTemplate.read(id)
    } else {
      const tpl = customTemplates.value.find(t => t.id === id)
      editorContent.value = tpl?.content ?? ''
    }
  } catch (e) {
    ui.error('读取失败：' + (e instanceof Error ? e.message : ''))
    editorContent.value = ''
  } finally {
    editorLoading.value = false
  }
}

// 保存当前编辑内容
async function saveEditor() {
  if (!activeTemplateId.value) return
  editorSaving.value = true
  try {
    if (activeTemplateType.value === 'system') {
      await window.api.promptTemplate.write(activeTemplateId.value, editorContent.value)
    } else {
      const tpl = customTemplates.value.find(t => t.id === activeTemplateId.value)
      const name = tpl?.name ?? '未命名'
      customTemplates.value = await window.api.promptTemplate.saveCustom(
        activeTemplateId.value, name, editorContent.value
      )
    }
    ui.success('模板已保存')
  } catch (e) {
    ui.error('保存失败：' + (e instanceof Error ? e.message : ''))
  } finally {
    editorSaving.value = false
  }
}

// 删除自定义模板
async function deleteCustomTemplate(id: string) {
  customTemplates.value = await window.api.promptTemplate.deleteCustom(id)
  if (activeTemplateId.value === id) {
    activeTemplateId.value = null
    editorContent.value = ''
  }
  ui.info('模板已删除')
}

// 新建自定义模板
async function addCustomTemplate() {
  const name = newTemplateName.value.trim()
  if (!name) { ui.warning('请输入模板名称'); return }
  addingTemplate.value = true
  try {
    customTemplates.value = await window.api.promptTemplate.saveCustom(null, name, '')
    const newTpl = customTemplates.value.find(t => t.name === name)
    if (newTpl) await selectTemplate(newTpl.id, 'custom')
    showAddDialog.value = false
    newTemplateName.value = ''
    ui.success(`模板「${name}」已创建`)
  } finally {
    addingTemplate.value = false
  }
}

// 覆盖到系统时选择目标的 ref
const applyTargetId = ref('en')

// 将自定义模板内容覆盖到指定系统模板
async function applyToSystem() {
  try {
    await window.api.promptTemplate.write(applyTargetId.value, editorContent.value)
    ui.success(`已覆盖到「${SYSTEM_TEMPLATES.find(t => t.id === applyTargetId.value)?.name}」`)
  } catch (e) {
    ui.error('覆盖失败：' + (e instanceof Error ? e.message : ''))
  }
}

// 设置页加载完成后同步加载
onMounted(async () => {
  try {
    settings.value = await window.api.settings.getAll()
  } catch (e) {
    ui.error('加载设置失败')
  } finally {
    loading.value = false
  }
  loadCustomTemplates()
})
</script>

<template>
  <div class="space-y-8 max-w-3xl">
    <!-- 页面标题 -->
    <div>
      <h1 class="font-serif text-3xl font-bold text-ui-deep-blue">系统设置</h1>
      <p class="text-xs text-ui-muted-blue tracking-widest uppercase mt-1">
        Settings // API Configuration // Output Preferences
      </p>
    </div>

    <!-- 保存成功提示 -->
    <Transition name="fade">
      <div
        v-if="saveSuccess"
        class="fixed top-24 right-8 z-50 flex items-center gap-2 text-sm px-4 py-2.5 rounded-lg"
        style="background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.30); color:#86EFAC; box-shadow:0 8px 32px rgba(0,0,0,0.40);"
      >
        <span class="material-symbols-outlined text-lg">check_circle</span>
        设置已保存
      </div>
    </Transition>

    <!-- 加载中 -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <span class="material-symbols-outlined text-3xl text-ui-muted-blue animate-spin">progress_activity</span>
    </div>

    <template v-else-if="settings">
      <!-- ═══ API 密钥配置 ═══ -->
      <section class="app-card p-6">
        <div class="flex items-center gap-2 mb-5">
          <span class="material-symbols-outlined text-brand-gold text-xl">key</span>
          <h2 class="font-serif font-semibold text-lg text-ui-heading-blue">API 密钥</h2>
        </div>

        <!-- GRASI 密钥 -->
        <div class="mb-5">
          <label class="block text-sm font-medium text-ui-deep-blue mb-1.5">
            GRASI 密钥
            <span class="text-xs text-ui-muted-blue font-normal ml-2">图片生成服务</span>
          </label>
          <div class="flex gap-2">
            <div class="relative flex-1">
              <input
                :type="showGrasiKey ? 'text' : 'password'"
                v-model="settings.apiKeys.grasi"
                placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                class="w-full px-4 py-2.5 pr-10 rounded-lg text-sm focus:outline-none transition-colors"
                style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
                @change="saveSetting('apiKeys.grasi', settings.apiKeys.grasi)"
              />
              <button
                class="absolute right-3 top-1/2 -translate-y-1/2 text-ui-muted-blue hover:text-ui-heading-blue"
                @click="showGrasiKey = !showGrasiKey"
              >
                <span class="material-symbols-outlined text-lg">
                  {{ showGrasiKey ? 'visibility_off' : 'visibility' }}
                </span>
              </button>
            </div>
            <button
              class="flex items-center gap-1.5 px-4 py-2.5 border border-ui-border rounded-lg text-sm text-ui-muted-blue hover:border-brand-gold hover:text-ui-heading-blue transition-all"
              :disabled="!settings.apiKeys.grasi || checkingBalance"
              @click="checkBalance"
            >
              <span class="material-symbols-outlined text-lg" :class="{ 'animate-spin': checkingBalance }">
                {{ checkingBalance ? 'progress_activity' : 'account_balance_wallet' }}
              </span>
              查余额
            </button>
          </div>
          <p v-if="grasiBalance !== null" class="text-xs mt-1.5" :style="grasiBalance >= 0 ? 'color:#86EFAC' : 'color:#FCA5A5'">
            {{ grasiBalance >= 0 ? `此密钥额度：${grasiBalance} 积分（若为"无限制额度"类型则为 0，请用下方查账户总余额）` : '查询失败，请检查密钥' }}
          </p>
        </div>

        <!-- GRASI 账户 Token（查账户总余额用） -->
        <div class="mb-5">
          <label class="block text-sm font-medium text-ui-deep-blue mb-1.5">
            GRASI 账户 Token
            <span class="text-xs text-ui-muted-blue font-normal ml-2">用于查询账户总积分（可选）</span>
          </label>
          <div class="flex gap-2">
            <div class="relative flex-1">
              <input
                :type="showGrasiToken ? 'text' : 'password'"
                v-model="settings.apiKeys.grasiToken"
                placeholder="GRASI 后台「用户信息」栏获取"
                class="w-full px-4 py-2.5 pr-10 rounded-lg text-sm focus:outline-none transition-colors"
                style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
                @change="saveSetting('apiKeys.grasiToken', settings.apiKeys.grasiToken)"
              />
              <button
                class="absolute right-3 top-1/2 -translate-y-1/2 text-ui-muted-blue hover:text-ui-heading-blue"
                @click="showGrasiToken = !showGrasiToken"
              >
                <span class="material-symbols-outlined text-lg">
                  {{ showGrasiToken ? 'visibility_off' : 'visibility' }}
                </span>
              </button>
            </div>
            <button
              class="flex items-center gap-1.5 px-4 py-2.5 border border-ui-border rounded-lg text-sm text-ui-muted-blue hover:border-brand-gold hover:text-ui-heading-blue transition-all"
              :disabled="!settings.apiKeys.grasiToken || checkingAccountBalance"
              @click="checkAccountBalance"
            >
              <span class="material-symbols-outlined text-lg" :class="{ 'animate-spin': checkingAccountBalance }">
                {{ checkingAccountBalance ? 'progress_activity' : 'account_balance' }}
              </span>
              查账户余额
            </button>
          </div>
          <p v-if="grasiAccountBalance !== null" class="text-xs mt-1.5" :style="grasiAccountBalance >= 0 ? 'color:#86EFAC' : 'color:#FCA5A5'">
            {{ grasiAccountBalance >= 0 ? `账户总余额：${grasiAccountBalance} 积分` : '查询失败，请检查 token' }}
          </p>
        </div>

        <!-- 阿里云密钥 -->
        <div>
          <label class="block text-sm font-medium text-ui-deep-blue mb-1.5">
            阿里云百炼密钥
            <span class="text-xs text-ui-muted-blue font-normal ml-2">文本/视觉模型</span>
          </label>
          <div class="relative">
            <input
              :type="showDashscopeKey ? 'text' : 'password'"
              v-model="settings.apiKeys.dashscope"
              placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              class="w-full px-4 py-2.5 pr-10 border border-ui-border rounded-lg text-sm text-ui-deep-blue placeholder:text-gray-300 focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors"
              @change="saveSetting('apiKeys.dashscope', settings.apiKeys.dashscope)"
            />
            <button
              class="absolute right-3 top-1/2 -translate-y-1/2 text-ui-muted-blue hover:text-ui-heading-blue"
              @click="showDashscopeKey = !showDashscopeKey"
            >
              <span class="material-symbols-outlined text-lg">
                {{ showDashscopeKey ? 'visibility_off' : 'visibility' }}
              </span>
            </button>
          </div>
        </div>
      </section>

      <!-- ═══ 网络节点 ═══ -->
      <section class="app-card p-6">
        <div class="flex items-center gap-2 mb-5">
          <span class="material-symbols-outlined text-brand-gold text-xl">dns</span>
          <h2 class="font-serif font-semibold text-lg text-ui-heading-blue">网络节点</h2>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <button
            class="flex items-center gap-3 p-4 border rounded-xl transition-all"
            :class="settings.network.grasiNode === 'domestic'
              ? 'border-brand-gold bg-brand-gold-light shadow-card'
              : 'border-ui-border hover:border-brand-gold hover:shadow-card'"
            @click="settings.network.grasiNode = 'domestic'; saveSetting('network.grasiNode', 'domestic')"
          >
            <span class="material-symbols-outlined text-2xl" :class="settings.network.grasiNode === 'domestic' ? 'text-brand-gold' : 'text-ui-muted-blue'">
              location_on
            </span>
            <div class="text-left">
              <p class="text-sm font-medium text-ui-deep-blue">国内节点</p>
              <p class="text-xs text-ui-muted-blue">grsai.dakka.com.cn</p>
            </div>
            <span
              v-if="settings.network.grasiNode === 'domestic'"
              class="material-symbols-outlined text-brand-gold ml-auto"
            >check_circle</span>
          </button>

          <button
            class="flex items-center gap-3 p-4 border rounded-xl transition-all"
            :class="settings.network.grasiNode === 'overseas'
              ? 'border-brand-gold bg-brand-gold-light shadow-card'
              : 'border-ui-border hover:border-brand-gold hover:shadow-card'"
            @click="settings.network.grasiNode = 'overseas'; saveSetting('network.grasiNode', 'overseas')"
          >
            <span class="material-symbols-outlined text-2xl" :class="settings.network.grasiNode === 'overseas' ? 'text-brand-gold' : 'text-ui-muted-blue'">
              public
            </span>
            <div class="text-left">
              <p class="text-sm font-medium text-ui-deep-blue">海外节点</p>
              <p class="text-xs text-ui-muted-blue">grsaiapi.com</p>
            </div>
            <span
              v-if="settings.network.grasiNode === 'overseas'"
              class="material-symbols-outlined text-brand-gold ml-auto"
            >check_circle</span>
          </button>
        </div>
      </section>

      <!-- ═══ 输出设置 ═══ -->
      <section class="app-card p-6">
        <div class="flex items-center gap-2 mb-5">
          <span class="material-symbols-outlined text-brand-gold text-xl">folder_open</span>
          <h2 class="font-serif font-semibold text-lg text-ui-heading-blue">输出设置</h2>
        </div>

        <!-- 保存路径 -->
        <div class="mb-5">
          <label class="block text-sm font-medium text-ui-deep-blue mb-1.5">保存目录</label>
          <div class="flex gap-2">
            <div class="flex-1 flex items-center px-4 py-2.5 bg-ui-hover-bg border border-ui-border rounded-lg">
              <span class="material-symbols-outlined text-ui-muted-blue text-lg mr-2">folder</span>
              <span class="text-sm text-ui-deep-blue truncate">
                {{ settings.output.basePath || '未设置' }}
              </span>
            </div>
            <button
              class="flex items-center gap-1.5 px-4 py-2.5 border border-ui-border rounded-lg text-sm text-ui-muted-blue hover:border-brand-gold hover:text-ui-heading-blue transition-all"
              @click="selectOutputDir"
            >
              <span class="material-symbols-outlined text-lg">drive_file_move</span>
              选择
            </button>
            <button
              v-if="settings.output.basePath"
              class="flex items-center gap-1.5 px-4 py-2.5 border border-ui-border rounded-lg text-sm text-ui-muted-blue hover:border-brand-gold hover:text-ui-heading-blue transition-all"
              @click="openOutputDir"
            >
              <span class="material-symbols-outlined text-lg">open_in_new</span>
              打开
            </button>
          </div>
        </div>

        <!-- 默认比例和尺寸 -->
        <div class="grid grid-cols-2 gap-5">
          <div>
            <label class="block text-sm font-medium text-ui-deep-blue mb-1.5">默认图片比例</label>
            <select
              v-model="settings.output.aspectRatio"
              class="w-full px-4 py-2.5 rounded-lg text-sm focus:outline-none transition-colors"
              style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
              @change="saveSetting('output.aspectRatio', settings.output.aspectRatio)"
            >
              <option v-for="ratio in ASPECT_RATIOS" :key="ratio" :value="ratio">{{ ratio }}</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-ui-deep-blue mb-1.5">默认图片尺寸</label>
            <select
              v-model="settings.output.imageSize"
              class="w-full px-4 py-2.5 rounded-lg text-sm focus:outline-none transition-colors"
              style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
              @change="saveSetting('output.imageSize', settings.output.imageSize)"
            >
              <option v-for="size in IMAGE_SIZES" :key="size" :value="size">{{ size }}</option>
            </select>
          </div>
        </div>
      </section>

      <!-- ═══ 默认模型 ═══ -->
      <section class="app-card p-6">
        <div class="flex items-center gap-2 mb-5">
          <span class="material-symbols-outlined text-brand-gold text-xl">smart_toy</span>
          <h2 class="font-serif font-semibold text-lg text-ui-heading-blue">默认模型</h2>
        </div>

        <div class="grid grid-cols-3 gap-5">
          <!-- 图片模型 -->
          <div>
            <label class="block text-sm font-medium text-ui-deep-blue mb-1.5">图片模型</label>
            <select
              v-model="settings.models.image"
              class="w-full px-4 py-2.5 rounded-lg text-sm focus:outline-none transition-colors"
              style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
              @change="saveSetting('models.image', settings.models.image)"
            >
              <option v-for="model in IMAGE_MODEL_CHAIN" :key="model" :value="model">{{ model }}</option>
            </select>
          </div>

          <!-- 文字模型 -->
          <div>
            <label class="block text-sm font-medium text-ui-deep-blue mb-1.5">文字模型</label>
            <select
              v-model="settings.models.text"
              class="w-full px-4 py-2.5 rounded-lg text-sm focus:outline-none transition-colors"
              style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
              @change="saveSetting('models.text', settings.models.text)"
            >
              <option v-for="model in TEXT_MODEL_CHAIN" :key="model" :value="model">{{ model }}</option>
            </select>
          </div>

          <!-- 视觉模型 -->
          <div>
            <label class="block text-sm font-medium text-ui-deep-blue mb-1.5">视觉模型</label>
            <select
              v-model="settings.models.vision"
              class="w-full px-4 py-2.5 rounded-lg text-sm focus:outline-none transition-colors"
              style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
              @change="saveSetting('models.vision', settings.models.vision)"
            >
              <option v-for="model in VISION_MODEL_CHAIN" :key="model" :value="model">{{ model }}</option>
            </select>
          </div>
        </div>

        <p class="text-xs text-ui-muted-blue mt-3">
          模型切换链：生图失败 2 次后自动尝试同系列下一个模型
        </p>

        <!-- 一键检测阿里云模型连通性 -->
        <div class="mt-5 border-t border-ui-border pt-5">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h3 class="text-sm font-bold text-ui-deep-blue">阿里云模型连通性检测</h3>
              <p class="text-xs text-ui-muted-blue mt-0.5">对每个文字/视觉模型发一次最小请求，看是否可用</p>
            </div>
            <button
              class="flex items-center gap-1.5 px-4 py-2 border border-ui-border rounded-lg text-sm text-ui-muted-blue hover:border-brand-gold hover:text-ui-heading-blue transition-all"
              :disabled="pinging"
              @click="pingAllModels"
            >
              <span class="material-symbols-outlined text-lg" :class="{ 'animate-spin': pinging }">
                {{ pinging ? 'progress_activity' : 'network_check' }}
              </span>
              {{ pinging ? '检测中...' : '一键检测' }}
            </button>
          </div>
          <div v-if="pingResults" class="grid grid-cols-2 gap-2">
            <div
              v-for="r in pingResults"
              :key="r.kind + r.model"
              :title="r.error"
              class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs border"
              :style="r.ok
                ? 'background:rgba(16,185,129,0.08); border-color:rgba(16,185,129,0.25);'
                : 'background:rgba(239,68,68,0.08); border-color:rgba(239,68,68,0.25);'"
            >
              <div class="flex items-center gap-2 min-w-0">
                <span class="material-symbols-outlined text-base" :style="r.ok ? 'color:#22C55E' : 'color:#EF4444'">
                  {{ r.ok ? 'check_circle' : 'cancel' }}
                </span>
                <span class="font-mono truncate" :style="r.ok ? 'color:#86EFAC' : 'color:#FCA5A5'">
                  {{ r.model }}
                </span>
                <span class="text-[10px] text-ui-muted-blue uppercase">{{ r.kind }}</span>
              </div>
              <span class="text-ui-muted-blue shrink-0">{{ r.ok ? `${r.latencyMs}ms` : '失败' }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- ═══ 提示词模板管理 ═══ -->
      <section class="app-card overflow-hidden">
        <!-- 标题栏 -->
        <div class="flex items-center justify-between px-6 py-4 border-b border-ui-border">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-brand-gold text-xl">edit_note</span>
            <h2 class="font-serif font-semibold text-lg text-ui-heading-blue">提示词模板</h2>
            <span class="text-[10px] text-ui-muted-blue uppercase tracking-widest ml-1">
              {{ SYSTEM_TEMPLATES.length }} 个系统 · {{ customTemplates.length }} 个自定义
            </span>
          </div>
          <button
            class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-brand-gold transition-all"
            style="background:rgba(201,168,76,0.10); border:1px solid rgba(201,168,76,0.25);"
            @click="showAddDialog = true"
          >
            <span class="material-symbols-outlined text-lg">add</span>
            新建自定义
          </button>
        </div>

        <!-- 两栏布局 -->
        <div class="flex" style="min-height:480px;">
          <!-- 左侧：模板列表 -->
          <div class="w-56 shrink-0 border-r border-ui-border overflow-y-auto">
            <!-- 系统模板 -->
            <div class="px-4 pt-4 pb-2">
              <p class="text-[10px] text-ui-muted-blue uppercase tracking-widest font-bold mb-2">系统内置</p>
              <button
                v-for="tpl in SYSTEM_TEMPLATES"
                :key="tpl.id"
                class="w-full text-left px-3 py-2.5 rounded-lg mb-1 transition-all group"
                :style="activeTemplateId === tpl.id && activeTemplateType === 'system'
                  ? 'background:rgba(201,168,76,0.12); border:1px solid rgba(201,168,76,0.30);'
                  : 'background:transparent; border:1px solid transparent;'"
                @click="selectTemplate(tpl.id, 'system')"
              >
                <div class="flex items-center gap-2">
                  <span
                    class="material-symbols-outlined text-base"
                    :style="activeTemplateId === tpl.id && activeTemplateType === 'system'
                      ? 'color:#C9A84C' : 'color:#7A85A0'"
                  >lock</span>
                  <span
                    class="text-xs font-bold truncate"
                    :style="activeTemplateId === tpl.id && activeTemplateType === 'system'
                      ? 'color:#F0EDEB' : 'color:#7A85A0'"
                  >{{ tpl.name }}</span>
                </div>
              </button>
            </div>

            <!-- 自定义模板 -->
            <div class="px-4 pt-3 pb-4">
              <p class="text-[10px] text-ui-muted-blue uppercase tracking-widest font-bold mb-2">我的自定义</p>
              <p v-if="customTemplates.length === 0" class="text-xs text-ui-muted-blue py-2 text-center">
                暂无，点击右上角新建
              </p>
              <div
                v-for="tpl in customTemplates"
                :key="tpl.id"
                class="relative group mb-1"
              >
                <button
                  class="w-full text-left px-3 py-2.5 rounded-lg transition-all"
                  :style="activeTemplateId === tpl.id && activeTemplateType === 'custom'
                    ? 'background:rgba(201,168,76,0.12); border:1px solid rgba(201,168,76,0.30);'
                    : 'background:transparent; border:1px solid transparent;'"
                  @click="selectTemplate(tpl.id, 'custom')"
                >
                  <div class="flex items-center gap-2 pr-5">
                    <span
                      class="material-symbols-outlined text-base"
                      :style="activeTemplateId === tpl.id && activeTemplateType === 'custom'
                        ? 'color:#C9A84C' : 'color:#7A85A0'"
                    >description</span>
                    <span
                      class="text-xs font-bold truncate"
                      :style="activeTemplateId === tpl.id && activeTemplateType === 'custom'
                        ? 'color:#F0EDEB' : 'color:#7A85A0'"
                    >{{ tpl.name }}</span>
                  </div>
                </button>
                <!-- 删除按钮（悬停显示） -->
                <button
                  class="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity text-ui-muted-blue hover:text-red-400"
                  @click.stop="deleteCustomTemplate(tpl.id)"
                >
                  <span class="material-symbols-outlined text-base">delete_outline</span>
                </button>
              </div>
            </div>
          </div>

          <!-- 右侧：编辑区 -->
          <div class="flex-1 flex flex-col p-5">
            <!-- 未选中时的占位 -->
            <div v-if="!activeTemplateId" class="flex-1 flex items-center justify-center">
              <div class="text-center">
                <span class="material-symbols-outlined text-4xl text-ui-muted-blue mb-3 block">edit_note</span>
                <p class="text-sm text-ui-muted-blue">从左侧选择一个模板进行编辑</p>
              </div>
            </div>

            <template v-else>
              <!-- 模板信息栏 -->
              <div class="flex items-center justify-between mb-3">
                <div>
                  <div class="flex items-center gap-2">
                    <span
                      class="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded"
                      :style="activeTemplateType === 'system'
                        ? 'background:rgba(201,168,76,0.15); color:#C9A84C;'
                        : 'background:rgba(255,255,255,0.08); color:#7A85A0;'"
                    >{{ activeTemplateType === 'system' ? '系统内置' : '自定义' }}</span>
                    <span class="text-sm font-bold text-ui-deep-blue">
                      {{ activeTemplateType === 'system'
                        ? SYSTEM_TEMPLATES.find(t => t.id === activeTemplateId)?.name
                        : customTemplates.find(t => t.id === activeTemplateId)?.name
                      }}
                    </span>
                  </div>
                  <p v-if="activeTemplateType === 'system'" class="text-[11px] text-ui-muted-blue mt-0.5">
                    {{ SYSTEM_TEMPLATES.find(t => t.id === activeTemplateId)?.description }}
                  </p>
                  <p v-else class="text-[11px] text-ui-muted-blue mt-0.5">
                    保存后仅存档，不影响任务执行；可"覆盖到系统"来替换正在使用的模板
                  </p>
                </div>

                <!-- 自定义模板额外操作：覆盖到系统 -->
                <div v-if="activeTemplateType === 'custom'" class="flex items-center gap-2">
                  <select
                    v-model="applyTargetId"
                    class="rounded-lg px-2 py-1.5 text-xs focus:outline-none"
                    style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
                  >
                    <option v-for="s in SYSTEM_TEMPLATES" :key="s.id" :value="s.id">{{ s.name }}</option>
                  </select>
                  <button
                    class="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs transition-all"
                    style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
                    @click="applyToSystem"
                  >
                    <span class="material-symbols-outlined text-sm">upload</span>
                    覆盖到系统
                  </button>
                </div>
              </div>

              <!-- 编辑器 -->
              <div v-if="editorLoading" class="flex-1 flex items-center justify-center">
                <span class="material-symbols-outlined text-2xl text-brand-gold animate-spin">progress_activity</span>
              </div>
              <textarea
                v-else
                v-model="editorContent"
                class="flex-1 w-full rounded-xl px-4 py-3 text-sm font-mono resize-none focus:outline-none transition-colors"
                style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.10); color:#E8ECF4; line-height:1.65;"
                spellcheck="false"
              />

              <!-- 底部操作 -->
              <div class="flex items-center justify-between mt-3">
                <p class="text-xs text-ui-muted-blue">
                  <template v-if="activeTemplateType === 'system'">
                    修改系统模板后立即生效（下次生图/标题生成时使用新版本）
                  </template>
                  <template v-else>
                    自定义模板存档在本地，可随时修改或删除
                  </template>
                </p>
                <button
                  class="yellow-button text-sm px-5"
                  :disabled="editorSaving || editorLoading"
                  @click="saveEditor"
                >
                  <span v-if="editorSaving" class="material-symbols-outlined text-lg animate-spin">progress_activity</span>
                  <span v-else class="material-symbols-outlined text-lg">save</span>
                  {{ editorSaving ? '保存中...' : '保存' }}
                </button>
              </div>
            </template>
          </div>
        </div>
      </section>

      <!-- 新建自定义模板弹窗 -->
      <AppDialog :open="showAddDialog" title="新建自定义模板" @close="showAddDialog = false; newTemplateName = ''">
        <div class="mb-5">
          <label class="block text-xs text-ui-muted-blue uppercase tracking-widest mb-2">模板名称</label>
          <input
            v-model="newTemplateName"
            type="text"
            placeholder="例如：高转化率服装图片提示词 V2"
            class="w-full rounded-lg px-4 py-2.5 text-sm focus:outline-none"
            style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); color:#E8ECF4;"
            @keyup.enter="addCustomTemplate"
          />
          <p class="text-[11px] text-ui-muted-blue mt-2">创建后可在编辑器中输入内容并保存</p>
        </div>
        <div class="flex gap-3">
          <button class="flex-1 ghost-button" @click="showAddDialog = false; newTemplateName = ''">取消</button>
          <button
            class="flex-1 yellow-button"
            :disabled="!newTemplateName.trim() || addingTemplate"
            @click="addCustomTemplate"
          >
            <span v-if="addingTemplate" class="material-symbols-outlined text-lg animate-spin">progress_activity</span>
            {{ addingTemplate ? '创建中...' : '创建' }}
          </button>
        </div>
      </AppDialog>

      <!-- ═══ 关于 ═══ -->
      <section class="app-card p-6">
        <div class="flex items-center gap-2 mb-3">
          <span class="material-symbols-outlined text-brand-gold text-xl">info</span>
          <h2 class="font-serif font-semibold text-lg text-ui-heading-blue">关于</h2>
        </div>
        <div class="text-sm text-ui-muted-blue space-y-1">
          <p>小萝卜AI — 跨境电商AI详情页图片生成工具</p>
          <p>版本：1.0.0-beta</p>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
