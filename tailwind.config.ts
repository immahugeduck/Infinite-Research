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
        ink: {
          950: '#07091a',
          900: '#0d1226',
          800: '#101a33',
          700: '#0f1830',
          600: '#162040',
        },
        cobalt: {
          400: '#4f8ef7',
          500: '#3b7ef0',
          600: '#2d6de0',
        },
        violet: {
          400: '#a78bfa',
          500: '#8b5cf6',
        },
        aurora: {
          cyan: '#22d3ee',
          green: '#34d399',
          pink: '#f472b6',
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 12px rgba(79,142,247,0.3)' },
          '50%': { boxShadow: '0 0 24px rgba(79,142,247,0.6)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
