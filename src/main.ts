import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import '@fontsource/zcool-kuaile/400.css'
import '@fontsource/baloo-2/latin-700.css'
import './styles/base.css'
import { unlockAudio } from './lib/audio'

// 移动端浏览器只允许在用户手势中解锁音频：首次交互时提前 resume AudioContext
function onFirstGesture(): void {
  unlockAudio()
  window.removeEventListener('pointerdown', onFirstGesture)
  window.removeEventListener('keydown', onFirstGesture)
}
window.addEventListener('pointerdown', onFirstGesture, { passive: true })
window.addEventListener('keydown', onFirstGesture)

createApp(App).use(router).mount('#app')
