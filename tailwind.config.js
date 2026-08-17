/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        cream: '#FFFEF0',
        ink:   '#0A0A0A',
        blue:  '#0052FF',
        yellow:'#FFE500',
        green: '#00C566',
        red:   '#FF3B3B',
      },
      boxShadow: {
        neo:   '4px 4px 0px 0px #0A0A0A',
        'neo-sm': '2px 2px 0px 0px #0A0A0A',
        'neo-lg': '6px 6px 0px 0px #0A0A0A',
        'neo-hover': '2px 2px 0px 0px #0A0A0A',
      },
      borderWidth: { 3: '3px' },
    },
  },
  plugins: [],
};
