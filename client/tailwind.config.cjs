module.exports = {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#0f766e',
          50: '#f0f7f5',
          100: '#d9ede7',
          200: '#b5dbd0',
          300: '#8bc5b4',
          400: '#5ea894',
          500: '#198776',
          600: '#0f766e',
          700: '#115e59',
          800: '#134e4a',
          900: '#0f3b37',
          950: '#082321',
        },
        'primary-accent': '#b45309',
        blue: {
          50: '#f0f7f5',
          100: '#d9ede7',
          200: '#b5dbd0',
          300: '#8bc5b4',
          400: '#5ea894',
          500: '#198776',
          600: '#0f766e',
          700: '#115e59',
          800: '#134e4a',
          900: '#0f3b37',
          950: '#082321',
        },
        indigo: {
          50: '#fdfaf4',
          100: '#fbf2e2',
          200: '#f5e1bf',
          300: '#ecc993',
          400: '#e1ac65',
          500: '#d38c35',
          600: '#b45309',
          700: '#9a4209',
          800: '#7c340d',
          900: '#642c0f',
          950: '#391505',
        },
        slate: {
          50: '#faf9f6',
          100: '#f4f2ec',
          200: '#e5e2da',
          300: '#d5d0c4',
          400: '#a39e93',
          500: '#736e64',
          600: '#575249',
          700: '#423e37',
          800: '#2d2a26',
          900: '#1c1a17',
          950: '#100f0d',
        },
        success: 'var(--success)',
        info: 'var(--info)',
        muted: 'var(--muted)',
        surface: 'var(--surface)',
        'bg-canvas': 'var(--bg-canvas)',
        'bg-secondary': 'var(--bg-secondary)'
      },
      fontFamily: {
        heading: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Arial'],
        body: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Arial']
      },
      borderRadius: {
        '3xl': 'var(--radius-xl)',
        '2xl': 'var(--radius-lg)'
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)'
      }
    },
  },
  plugins: [],
}

