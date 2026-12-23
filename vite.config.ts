import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// GitHub Pages 项目站点部署在 /petit-scores/ 子路径下；
// Cloudflare Pages 部署在根路径，构建时通过 --base=/ 覆盖。
export default defineConfig({
  base: '/petit-scores/',
  plugins: [vue()],
  build: {
    outDir: 'dist',
    target: 'es2022',
    rollupOptions: {
      output: {
        // 曲库数据与索引单独成块，便于缓存复用
        manualChunks(id) {
          if (id.includes('/src/data/songs.json') || id.includes('/src/composables/useLibrary')) {
            return 'library'
          }
        },
      },
    },
  },
})
