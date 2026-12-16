/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        octo: {
          bg: '#0E0028',
          navy: '#140536',
          panel: '#1B0B45',
          card: '#231054',
          border: '#341D70',
          pink: '#FF2A85',
          magenta: '#F050F8',
          turquoise: '#00E5C3',
          purple: '#8B5CF6',
          violet: '#B794F6',
          text: '#F7F5FF',
          muted: '#B4A9D6',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
