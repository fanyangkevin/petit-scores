import { ref } from 'vue'

/** 全局节拍器开关（在分类页工具栏中切换） */
export const metroOn = ref(true)

export function toggleMetronome(): void {
  metroOn.value = !metroOn.value
}
