import { app, BrowserWindow, shell, protocol, net } from 'electron'
import { join, resolve } from 'path'
import { pathToFileURL } from 'url'
import { is } from '@electron-toolkit/utils'
// 副作用 import：注入 Electron 实现到 platform/logger 抽象层
import './platform/electron-paths'
import './services/logger/electron-log-sink'
import { registerAllIpcHandlers } from './ipc'
import { configStore } from './services/config-store/electron-driver'
import { getPlatformPaths } from './platform/paths'
import { resolveAuthorizedSafeFilePath } from './platform/safe-file'
import { logger } from './services/logger/logger'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    show: false,
    // macOS 标题栏样式
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 28 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // 窗口准备好后再显示，避免白屏闪烁
  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  // 外部链接用系统浏览器打开
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // 开发环境加载 dev server，生产环境加载打包文件
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// 注册所有 IPC 处理器
const { shutdown } = registerAllIpcHandlers()

// 注册 safe-file:// 协议：渲染进程用它在 <img> 里加载本地生成的图片
// 默认 webSecurity 会拦 file:// ，所以用自定义协议在主进程代理读取
protocol.registerSchemesAsPrivileged([
  { scheme: 'safe-file', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
])

app.whenReady().then(() => {
  protocol.handle('safe-file', async (req) => {
    const url = new URL(req.url)
    // pathname 开头带 /，host 可能为空；这里两种拼法都容错
    const filePath = resolve(decodeURIComponent((url.host ? '/' + url.host : '') + url.pathname))
    const allowedDirs = [
      configStore.getNestedSetting('output.basePath'),
      getPlatformPaths().getTempDir()
    ].filter((dir): dir is string => typeof dir === 'string' && dir.trim().length > 0)
    const authorizedPath = await resolveAuthorizedSafeFilePath(filePath, allowedDirs)
    if (!authorizedPath) {
      logger.warn('拒绝读取未授权的 safe-file 路径', { filePath })
      return new Response('Forbidden', { status: 403 })
    }
    return net.fetch(pathToFileURL(authorizedPath).toString())
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// 优雅退出：关闭前停止任务并保存状态
app.on('before-quit', () => {
  shutdown()
})

// 导出 mainWindow 供 IPC handler 使用
export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}
