/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7f2',
          100: '#d7ecdf',
          200: '#b3d9c4',
          300: '#84bd9f',
          400: '#549a79',
          500: '#357c5e',
          600: '#26644b',
          700: '#20503e',
          800: '#1c4033',
          900: '#17342a',
        },
      },
      fontFamily: {
        sans: ['Cairo', 'Tajawal', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
