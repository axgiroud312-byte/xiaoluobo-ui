/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{vue,ts,html}'],
  theme: {
    extend: {
      colors: {
        brand: {
          gold: '#FFD700',
          'gold-hover': '#E6C200',
          'gold-light': 'rgba(255, 215, 0, 0.1)'
        },
        ui: {
          'deep-blue': '#0F172A',
          'heading-blue': '#1E3A8A',
          'muted-blue': '#64748B',
          border: '#CBD5E1',
          'sidebar-bg': '#F0F7FF',
          'header-bg': '#EBF5FF',
          'card-bg': '#FFFFFF',
          'hover-bg': '#F8FAFC'
        }
      },
      fontFamily: {
        serif: ['Noto Serif SC', 'serif'],
        sans: ['Noto Sans SC', 'sans-serif'],
        display: ['Cinzel', 'serif']
      },
      width: {
        sidebar: '288px'
      },
      height: {
        navbar: '80px'
      },
      boxShadow: {
        card: '0 1px 3px rgba(0, 0, 0, 0.05)',
        'card-hover': '0 4px 12px rgba(0, 0, 0, 0.1)',
        gold: '0 0 20px rgba(255, 215, 0, 0.3)'
      }
    }
  },
  plugins: []
}
