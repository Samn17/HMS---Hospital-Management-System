import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        teal: {
          50: '#F0F9F8',
          100: '#D9F0ED',
          200: '#B3E1DB',
          300: '#8CD2C8',
          400: '#3FC1B8',
          500: '#149B94',
          600: '#0E8983',
          700: '#0B7A75', // Primary brand color
          800: '#08635F', // Hover state
          900: '#054643',
        },
        hospital: {
          sidebar: '#111827',
          surface: '#F8FAFC',
          card: '#FFFFFF',
          border: '#E2E8F0',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
