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
        soft: '0 10px 40px -12px rgba(7,20,38,0.18)',
        card: '0 1px 2px rgba(7,20,38,0.06), 0 12px 32px -12px rgba(7,20,38,0.22)',
        glow: '0 0 0 1px rgba(255,201,40,0.35), 0 12px 40px -8px rgba(255,201,40,0.55)',
        blue: '0 18px 50px -14px rgba(23,105,255,0.65)',
      },
      transitionDuration: {
        fast: '180ms',
      },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        pulseRing: { '0%': { transform: 'scale(1)', opacity: '0.6' }, '100%': { transform: 'scale(1.7)', opacity: '0' } },
        shine: { '0%': { backgroundPosition: '200% 0' }, '100%': { backgroundPosition: '-200% 0' } },
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        pulseRing: 'pulseRing 2s ease-out infinite',
        shine: 'shine 6s linear infinite',
      },
    },
  },
  plugins: [],
}
