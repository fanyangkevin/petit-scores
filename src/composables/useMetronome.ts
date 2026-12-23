import { ref, watch } from 'vue'

const METRO_KEY = 'petit-scores:metronome'

function readMetro(): boolean {
  try {
    return localStorage.getItem(METRO_KEY) !== 'off'
  } catch {
    return true
  }
}

/** 全局节拍器开关（在分类页工具栏中切换），持久化到 localStorage */
export const metroOn = ref(readMetro())

watch(metroOn, (value) => {
  try {
    localStorage.setItem(METRO_KEY, value ? 'on' : 'off')
  } catch {
    /* 忽略存储失败 */
  }
})

export function toggleMetronome(): void {
  metroOn.value = !metroOn.value
}
