/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bakery: {
          primary: '#14532D',
          primaryDark: '#0F3F22',
          primaryLight: '#DCFCE7',
          bg: '#F3F4F6',
        },
      },
    },
  },
  plugins: [],
};
