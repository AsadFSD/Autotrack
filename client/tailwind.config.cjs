module.exports = {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        primary: 'var(--brand-primary)',
        'primary-accent': 'var(--brand-accent)',
        success: 'var(--success)',
        info: 'var(--info)',
        muted: 'var(--muted)',
        surface: 'var(--surface)',
        'bg-canvas': 'var(--bg-canvas)',
        'bg-secondary': 'var(--bg-secondary)'
      },
      fontFamily: {
        heading: ['Poppins', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Arial'],
        body: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Arial']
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
