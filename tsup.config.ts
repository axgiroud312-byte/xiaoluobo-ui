import { defineConfig } from 'tsup'

// CLI 打包：单文件 ESM，带 shebang
export default defineConfig({
  entry: ['src/cli/index.ts'],
  // 用 CJS 格式：commander 等 CJS 依赖能直接 require 内置模块
  format: ['cjs'],
  target: 'node18',
  outDir: 'dist/cli',
  outExtension: () => ({ js: '.cjs' }),
  clean: true,
  bundle: true,
  splitting: false,
  sourcemap: false,
  dts: false,
  tsconfig: 'tsconfig.cli.json',
  // 源文件 src/cli/index.ts 首行已有 shebang，tsup 会自动保留，不再单独加 banner
  // electron-store 与 electron-log 仅 Electron 端使用，CLI 永远不会执行到引用它们的副作用模块
  // 显式 external 防止 tsup 试图打包并报错
  external: ['electron', 'electron-store', 'electron-log']
})
