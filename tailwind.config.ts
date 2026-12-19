import type { Config } from 'tailwindcss';
const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#202932', soft: '#566270' },
        line: { DEFAULT: '#e2e6ea', dark: '#2c343c' },
        paper: { DEFAULT: '#f4f6f8', dark: '#11161b' },
        panel: { DEFAULT: '#ffffff', dark: '#182027' },
        accent: { DEFAULT: '#2f6fed', soft: '#e9f0ff', dark: '#1d4fc4' },
      },
      fontFamily: { sans: ['var(--font-manrope)', 'system-ui', 'sans-serif'] },
      borderRadius: { xl2: '14px' },
    },
  },
  plugins: [],
};
export default config;
