import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'

/** Lets the browser fetch the three pixel fonts straight away, instead of after the styles */
const preloadFonts: Plugin = {
  name: 'preload-fonts',
  transformIndexHtml: (_html, { bundle }) =>
    Object.keys(bundle ?? {}).filter(file => /-latin-400-normal.*\.woff2$/.test(file)).map(file => ({
      tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${file}`, crossorigin: '' }, injectTo: 'head' as const,
    })),
}

export default defineConfig({
  plugins: [
    react(),
    preloadFonts,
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
