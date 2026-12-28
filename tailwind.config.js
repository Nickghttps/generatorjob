/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './App.tsx', './components/**/*.tsx', './i18n.tsx'],
  theme: {
    extend: {
      colors: {
        brand: { black: '#14100C', orange: '#FF5A00', amber: '#FFD23F' },
      },
      fontFamily: { sans: ['Archivo', 'system-ui', 'sans-serif'] },
      animation: { 'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite' },
    },
  },
  plugins: [],
};
