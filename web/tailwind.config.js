/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        warm: {
          50: '#fffbf5',
          100: '#fff8ee',
          200: '#ffefd6',
          300: '#ffe0b2',
          400: '#ffcc80',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
          800: '#92400e',
          900: '#78350f',
          950: '#3d2c1e'
        },
        surface: {
          light: '#fff8ee',
          dark: '#2d2420'
        }
      },
      fontSize: {
        'elder': '24px',
        'elder-lg': '32px',
        'elder-xl': '48px',
        'elder-btn': '28px'
      },
      minHeight: {
        'mic': '40vh',
        'touch': '64px'
      },
      minWidth: {
        'touch': '64px'
      },
      spacing: {
        'touch': '64px'
      }
    }
  },
  plugins: []
};
