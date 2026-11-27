import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Path relatif supaya build jalan di GitHub Pages dengan nama repo apa pun.
  base: './',
  plugins: [react()],
})
