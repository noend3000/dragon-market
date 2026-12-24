import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#0c2347', light: '#1b3f73' },
        sky: { DEFAULT: '#a9d8f5', soft: '#dff1fc', deep: '#0b5c94' },
        mist: '#f4f6f8',
        line: '#dde3ea',
        slate: '#51617a',
        gold: { DEFAULT: '#c9982f', light: '#edc968' },
        danger: '#b3261e',
      },
      fontFamily: {
        sans: ['"Figtree Variable"', 'system-ui', 'sans-serif'],
        display: ['Gabarito', '"Figtree Variable"', 'system-ui', 'sans-serif'],
      },
      maxWidth: { site: '1240px' },
    },
  },
  plugins: [],
} satisfies Config;
