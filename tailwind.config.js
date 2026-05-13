/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Core backgrounds - slightly brighter for better contrast
        base:            '#080f0c',
        surface:         '#0a1a14',
        panel:           '#0c1f1a',

        // Borders
        border:          '#2e5a4a',
        'border-bright': '#3f7a63',

        // Accent system - vibrant green
        accent:          '#00ff9f',
        'accent-dim':    '#7fffd1',

        // Light text variants
        silver:          '#e6f0eb',
        'silver-dim':    '#9ec5b8',

        // Header / brighter UI text
        header:          '#e6f0eb',
        'header-dim':    '#b8e0d2',

        // Status colors
        green:           '#22ffaa',
        amber:           '#f5c04a',
        red:             '#ff6b6b',

        // Typography
        text:            '#e6f0eb',
        muted:           '#9ec5b8',
        subtle:          '#6a9b8a',

        // Extra utility colors
        'panel-hover':   '#1f3f35',
        tertiary:        '#0f2a22',
        
        // Changed from blue to green
        'accent-bg':     'rgba(0, 255, 158, 0.12)',

        success:         '#22ffaa',
        warning:         '#f5c04a',
        danger:          '#ff6b6b',
      },

      fontFamily: {
        display: ['"Segoe UI"', 'Tahoma', 'Arial', 'sans-serif'],
        mono: ['Consolas', '"Courier New"', 'monospace'],
      },

      boxShadow: {
        soft: '0 2px 8px rgba(0, 0, 0, 0.5)',
        strong: '0 4px 16px rgba(0, 0, 0, 0.9)',
        success: '0 4px 12px rgba(34, 255, 170, 0.35)',
      },

      backgroundColor: {
        'active-quest': 'rgba(0, 255, 158, 0.15)',
        'warning-soft': 'rgba(245, 192, 74, 0.15)',
      },

      borderColor: {
        group: '#1f3f35',
      },
    },
  },
  plugins: [],
}