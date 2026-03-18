/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // ── Backgrounds ───────────────────────────────────────────────
        base:           '#dce8f4',   // bright blue-white content area
        surface:        '#e8f2fc',   // slightly lighter — cards/rows
        panel:          '#c8d8ec',   // inset panels, inputs, buttons
        // ── Borders ───────────────────────────────────────────────────
        border:         '#7a9cc8',   // medium blue frame border
        'border-bright':'#4a6898',   // stronger blue border
        // ── Text ──────────────────────────────────────────────────────
        text:           '#141e38',   // deep RO navy
        muted:          '#3a567a',   // mid blue-slate
        subtle:         '#7090b8',   // lighter hint text
        // ── Accent (RO selection highlight / button blue) ─────────────
        accent:         '#2050a0',   // title-bar blue, buttons
        'accent-dim':   '#163880',
        // ── Title bar chrome ──────────────────────────────────────────
        titlebar:       '#1c2e5c',   // the dark navy title bar
        'titlebar-text':'#c8daf0',   // light text on title bar
        // ── Semantic ──────────────────────────────────────────────────
        green:          '#1a6a2a',
        amber:          '#8a5800',
        red:            '#9a1818',
        // ── Row highlight (selected skill row in screenshot) ──────────
        highlight:      '#a8c8e8',
      },
      fontFamily: {
        display: ['"Segoe UI"', 'Tahoma', 'Arial', 'sans-serif'],
        mono:    ['Consolas', '"Courier New"', 'monospace'],
      },
    },
  },
  plugins: [],
}
