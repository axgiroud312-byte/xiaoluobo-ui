<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type { AppSettings } from '@shared/types/settings.types'
import { IMAGE_MODEL_CHAIN, TEXT_MODEL_CHAIN, VISION_MODEL_CHAIN, ASPECT_RATIOS, IMAGE_SIZES } from '@shared/constants/models'
import { useUiStore } from '@renderer/stores/ui.store'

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

// 加载设置
onMounted(async () => {
  try {
    settings.value = await window.api.settings.getAll()
  } catch (e) {
    ui.error('加载设置失败')
  } finally {
    loading.value = false
  }
})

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
        class="fixed top-24 right-8 z-50 flex items-center gap-2 bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-2.5 rounded-lg shadow-card"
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
      <section class="bg-white border border-ui-border rounded-xl p-6">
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
                class="w-full px-4 py-2.5 pr-10 border border-ui-border rounded-lg text-sm text-ui-deep-blue placeholder:text-gray-300 focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors"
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
          <p v-if="grasiBalance !== null" class="text-xs mt-1.5" :class="grasiBalance >= 0 ? 'text-green-600' : 'text-red-500'">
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
                class="w-full px-4 py-2.5 pr-10 border border-ui-border rounded-lg text-sm text-ui-deep-blue placeholder:text-gray-300 focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors"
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
          <p v-if="grasiAccountBalance !== null" class="text-xs mt-1.5" :class="grasiAccountBalance >= 0 ? 'text-green-600' : 'text-red-500'">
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
      <section class="bg-white border border-ui-border rounded-xl p-6">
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
      <section class="bg-white border border-ui-border rounded-xl p-6">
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
              class="w-full px-4 py-2.5 border border-ui-border rounded-lg text-sm text-ui-deep-blue bg-white focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors"
              @change="saveSetting('output.aspectRatio', settings.output.aspectRatio)"
            >
              <option v-for="ratio in ASPECT_RATIOS" :key="ratio" :value="ratio">{{ ratio }}</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-ui-deep-blue mb-1.5">默认图片尺寸</label>
            <select
              v-model="settings.output.imageSize"
              class="w-full px-4 py-2.5 border border-ui-border rounded-lg text-sm text-ui-deep-blue bg-white focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors"
              @change="saveSetting('output.imageSize', settings.output.imageSize)"
            >
              <option v-for="size in IMAGE_SIZES" :key="size" :value="size">{{ size }}</option>
            </select>
          </div>
        </div>
      </section>

      <!-- ═══ 默认模型 ═══ -->
      <section class="bg-white border border-ui-border rounded-xl p-6">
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
              class="w-full px-4 py-2.5 border border-ui-border rounded-lg text-sm text-ui-deep-blue bg-white focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors"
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
              class="w-full px-4 py-2.5 border border-ui-border rounded-lg text-sm text-ui-deep-blue bg-white focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors"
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
              class="w-full px-4 py-2.5 border border-ui-border rounded-lg text-sm text-ui-deep-blue bg-white focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold transition-colors"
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
              :class="r.ok ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'"
            >
              <div class="flex items-center gap-2 min-w-0">
                <span class="material-symbols-outlined text-base" :class="r.ok ? 'text-green-600' : 'text-red-500'">
                  {{ r.ok ? 'check_circle' : 'cancel' }}
                </span>
                <span class="font-mono truncate" :class="r.ok ? 'text-green-900' : 'text-red-900'">
                  {{ r.model }}
                </span>
                <span class="text-[10px] text-ui-muted-blue uppercase">{{ r.kind }}</span>
              </div>
              <span class="text-ui-muted-blue shrink-0">{{ r.ok ? `${r.latencyMs}ms` : '失败' }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- ═══ 关于 ═══ -->
      <section class="bg-white border border-ui-border rounded-xl p-6">
        <div class="flex items-center gap-2 mb-3">
          <span class="material-symbols-outlined text-brand-gold text-xl">info</span>
          <h2 class="font-serif font-semibold text-lg text-ui-heading-blue">关于</h2>
        </div>
        <div class="text-sm text-ui-muted-blue space-y-1">
          <p>小萝卜UI — 跨境电商AI详情页图片生成工具</p>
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
