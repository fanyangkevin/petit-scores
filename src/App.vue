<template>
  <SiteHeader />
  <RouterView />
</template>

<script setup lang="ts">
import { watchEffect } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { practiceOpen } from './composables/usePractice'
import SiteHeader from './components/SiteHeader.vue'

const route = useRoute()

/** 按页面顶部主色更新浏览器状态栏 / 地址栏配色，让手机端状态栏与页面融为一体 */
function resolveThemeColor(path: string): string {
  const first = path.split('/').filter(Boolean)[0] ?? ''
  if (first === 'me') return '#d8f3e6'
  if (first === 'guitar') return '#ffd7bf'
  if (first === 'recorder') return '#c9eedd'
  return '#e7f7ef'
}

watchEffect(() => {
  if (typeof document === 'undefined') return
  const color = practiceOpen.value ? '#111c1a' : resolveThemeColor(route.path)
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.appendChild(meta)
  }
  meta.content = color
})
</script>
