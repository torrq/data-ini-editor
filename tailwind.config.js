/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // All colors reference CSS vars — theme is set by [data-mode] in index.css
        base:            'var(--c-base)',
        surface:         'var(--c-surface)',
        panel:           'var(--c-panel)',
        border:          'var(--c-border)',
        'border-bright': 'var(--c-border-bright)',
        accent:          'var(--c-accent)',
        'accent-dim':    'var(--c-accent-dim)',
        silver:          'var(--c-silver)',
        'silver-dim':    'var(--c-silver-dim)',
        header:          'var(--c-header)',
        'header-dim':    'var(--c-header-dim)',
        green:           'var(--c-green)',
        amber:           'var(--c-amber)',
        red:             'var(--c-red)',
        text:            'var(--c-text)',
        muted:           'var(--c-muted)',
        subtle:          'var(--c-subtle)',
        'panel-hover':   'var(--c-panel-hover)',
        tertiary:        'var(--c-tertiary)',
        titlebar:        'var(--c-titlebar)',
        'titlebar-text': 'var(--c-titlebar-text)',
        highlight:       'var(--c-highlight)',
      },
      fontFamily: {
        display: ['"Segoe UI"', 'Tahoma', 'Arial', 'sans-serif'],
        mono:    ['Consolas', '"Courier New"', 'monospace'],
      },
      boxShadow: {
        soft:    '0 2px 8px rgba(0,0,0,0.5)',
        strong:  '0 4px 16px rgba(0,0,0,0.9)',
        success: '0 4px 12px var(--c-accent-shadow)',
      },
    },
  },
  plugins: [],
}
