/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#071426', 900: '#040C18', 800: '#0B1D36', 700: '#112848' },
        electric: { DEFAULT: '#1769FF', 400: '#4D8BFF', 600: '#0F55D6' },
        sun: { DEFAULT: '#FFC928', 300: '#FFD95E', 600: '#E6AF0B' },
        mist: '#F3F5F9',
        whatsapp: '#25D366',
      },
      fontFamily: {
        display: ['Sora', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 24px -12px rgba(7,20,38,0.16)',
        card: '0 1px 2px rgba(7,20,38,0.05), 0 10px 24px -16px rgba(7,20,38,0.18)',
        glow: '0 0 0 1px rgba(255,201,40,0.28), 0 10px 24px -10px rgba(255,201,40,0.4)',
        blue: '0 12px 28px -14px rgba(23,105,255,0.45)',
      },
      transitionDuration: {
        fast: '180ms',
      },
    },
  },
  plugins: [],
}
