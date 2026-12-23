import { ref, watch } from 'vue'
import {
  PROFILE_KEY,
  addPracticeRecord,
  createEmptyProfile,
  sanitizeProfile,
  type NewBestFlags,
  type PracticeRecord,
  type ProfileState,
} from '../lib/practice'

function loadProfile(): ProfileState {
  try {
    if (typeof localStorage === 'undefined') return createEmptyProfile()
    const raw = localStorage.getItem(PROFILE_KEY)
    if (!raw) return createEmptyProfile()
    return sanitizeProfile(JSON.parse(raw))
  } catch {
    return createEmptyProfile()
  }
}

/** 本地「我的」数据：收藏、已学会、每首最佳成绩与练习历史，全部存 localStorage */
export const profile = ref<ProfileState>(loadProfile())

function persist(): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile.value))
  } catch {
    /* 隐私模式或存储已满时忽略 */
  }
}

watch(profile, persist, { deep: true })

export function toggleFavorite(songId: string): void {
  const list = profile.value.favorites
  const index = list.indexOf(songId)
  if (index >= 0) list.splice(index, 1)
  else list.unshift(songId)
}

export function toggleLearned(songId: string): void {
  const list = profile.value.learned
  const index = list.indexOf(songId)
  if (index >= 0) list.splice(index, 1)
  else list.unshift(songId)
}

export function isFavorite(songId: string): boolean {
  return profile.value.favorites.includes(songId)
}

export function isLearned(songId: string): boolean {
  return profile.value.learned.includes(songId)
}

export function recordPractice(record: PracticeRecord): NewBestFlags {
  return addPracticeRecord(profile.value, record)
}
