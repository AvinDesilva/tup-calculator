import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    react(),
  ],
  build: {
    sourcemap: false,
    // The site's content security policy blocks fonts inlined as data URIs
    assetsInlineLimit: file => /\.woff2?$/.test(file) ? false : undefined,
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: false,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
})
