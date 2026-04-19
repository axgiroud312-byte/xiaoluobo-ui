/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{vue,ts,html}'],
  theme: {
    extend: {
      colors: {
        brand: {
          gold: '#C9A84C',
          'gold-hover': '#D4B96A',
          'gold-light': 'rgba(201, 168, 76, 0.15)',
          'gold-glow': 'rgba(201, 168, 76, 0.30)',
        },
        ui: {
          // 文字层级
          'deep-blue': '#E8ECF4',
          'heading-blue': '#F0EDEB',
          'muted-blue': '#7A85A0',
          // 边框
          border: 'rgba(255, 255, 255, 0.09)',
          'border-strong': 'rgba(255, 255, 255, 0.16)',
          // 背景层级（由深到浅）
          base: '#0A0C12',
          surface: '#111520',
          'sidebar-bg': '#111827',
          'header-bg': '#0D1117',
          'card-bg': '#1C2133',
          'hover-bg': '#1E2435',
          elevated: '#242A3A',
        }
      },
      fontFamily: {
        serif: ['Noto Serif SC', 'serif'],
        sans: ['Noto Sans SC', 'sans-serif'],
        display: ['Cinzel', 'serif']
      },
      width: {
        sidebar: '280px'
      },
      height: {
        navbar: '72px'
      },
      boxShadow: {
        card: '0 1px 0 rgba(255,255,255,0.05), 0 2px 8px rgba(0,0,0,0.40)',
        'card-hover': '0 0 0 1px rgba(201,168,76,0.25), 0 16px 48px rgba(0,0,0,0.50)',
        gold: '0 0 24px rgba(201, 168, 76, 0.40)',
        'gold-sm': '0 0 12px rgba(201, 168, 76, 0.20)',
        glow: '0 0 40px rgba(59, 130, 246, 0.12)',
        deep: '0 4px 24px rgba(0, 0, 0, 0.60)',
      }
    }
  },
  plugins: []
}
