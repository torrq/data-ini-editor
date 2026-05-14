import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const osroMode = process.env.OSRO_MODE || 'MR'

export default defineConfig({
  plugins: [react()],
  define: {
    __OSRO_MODE__: JSON.stringify(osroMode),
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
  },
  envPrefix: ['VITE_', 'TAURI_'],
  build: {
    target: ['es2021', 'chrome100', 'safari13'],
    minify: !process.env.TAURI_DEBUG ? 'esbuild' : false,
    sourcemap: !!process.env.TAURI_DEBUG,
  },
})
