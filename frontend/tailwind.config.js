/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        maroon: {
          50: '#FBF1F2',
          100: '#F5DDE0',
          200: '#E9B9C0',
          300: '#D78A96',
          400: '#B85566',
          500: '#8C1E30',
          600: '#7A1828',
          700: '#6E1423',
          800: '#56101C',
          900: '#4A0E19',
          950: '#2E070E',
        },
        gold: {
          50: '#FDF8EC',
          100: '#F8ECD0',
          200: '#F0D89F',
          300: '#E4C069',
          400: '#D4A94A',
          500: '#C99A3C',
          600: '#B8862F',
          700: '#96691F',
          800: '#7A541C',
          900: '#65461B',
        },
        cream: {
          DEFAULT: '#FBF6EC',
          50: '#FDFBF6',
          100: '#FBF6EC',
          200: '#F4EBD9',
          300: '#E9DCC2',
        },
        ink: {
          DEFAULT: '#211714',
          light: '#5B5049',
          muted: '#8A7E76',
        },
        line: '#E4DCC9',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(33,23,20,0.04), 0 8px 24px -12px rgba(33,23,20,0.12)',
        lift: '0 12px 32px -12px rgba(110,20,35,0.28)',
      },
      backgroundImage: {
        'paper-grain': 'radial-gradient(circle at 1px 1px, rgba(110,20,35,0.05) 1px, transparent 0)',
      },
    },
  },
  plugins: [],
};
