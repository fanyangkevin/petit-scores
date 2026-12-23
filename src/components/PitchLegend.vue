<template>
  <div class="legend-card">
    <div class="legend-main">
      <div class="pitch-strip">
        <button
          v-for="item in items"
          :key="item.key"
          class="pitch-chip"
          :class="{ down: downKey === item.key }"
          type="button"
          @click="playKey(item.key)"
        >
          <b :class="item.labelClass">{{ item.primary }}</b>
          <span>{{ item.secondary }}</span>
        </button>
      </div>
      <div class="help">
        <template v-if="isGuitar">
          <div>吉他伴奏谱：按键位弹和弦 <b>A=C · S=Dm · D=Em · F=F · J=G · K=Am · L=G7</b></div>
          <div>每个小格 = <b>1 拍</b>（左上角为小节内拍号）· <code>–</code> 延音不重新拨弦 · <code>·</code> 休止 · 方括号内等分这一拍（格宽相等）</div>
          <div>播放时当前拍逐格亮起，可开/关节拍器；点击和弦可试听，电脑键盘 A S D F J K L 也可试弹</div>
        </template>
        <template v-else>
          <div>每个小格 = <b>1 拍</b>，格内左上角数字是该小节的第几拍；方框 = 1 小节</div>
          <div><code>字母</code> 按一下占 1 拍 · <code>–</code> 延音（保持上一个音，<b>不重新按键</b>，跨小节也保持） · <code>·</code> 休止</div>
          <div>方括号 <code>[AS]</code> 把 1 拍<b>等分成 2 格</b>（各半拍）；<code>[F-FF]</code> 等分成 4 格（各 1/4 拍），格宽相等就是均分</div>
          <div>播放时当前拍会逐格亮起，可开/关节拍器；点击音符可试听，电脑键盘 A S D F J K L 也可试弹</div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Instrument } from '../types/song'
import {
  CHORD_FREQ,
  DIGITS,
  GUITAR_CHORDS,
  NOTE_FREQ,
  NOTE_KEYS,
  SOLFEGE,
  type NoteKey,
} from '../lib/constants'
import { playChord, playTone, preloadAudioSamples } from '../lib/audio'
import { practiceOpen } from '../composables/usePractice'

const props = defineProps<{ instrument: Instrument }>()
const isGuitar = computed(() => props.instrument === 'guitar')
const downKey = ref<string | null>(null)
let downTimer: number | undefined

const items = computed(() =>
  NOTE_KEYS.map((key, index) => ({
    key,
    primary: isGuitar.value ? GUITAR_CHORDS[key] : key,
    secondary: isGuitar.value ? `键 ${key}` : `${DIGITS[index]} · ${SOLFEGE[index]}`,
    labelClass: isGuitar.value ? 'gchord-label' : `p${index + 1}`,
  })),
)

function flash(key: string): void {
  downKey.value = key
  if (downTimer) window.clearTimeout(downTimer)
  downTimer = window.setTimeout(() => {
    downKey.value = null
  }, 170)
}

function playKey(key: NoteKey): void {
  if (isGuitar.value) {
    playChord(CHORD_FREQ[GUITAR_CHORDS[key]], 450, 0, 0.2)
    flash(key)
  } else {
    playTone(NOTE_FREQ[key], 110, 0, 0.3)
    flash(key)
  }
}

const KEY_MAP: Record<string, NoteKey> = {
  KeyA: 'A',
  KeyS: 'S',
  KeyD: 'D',
  KeyF: 'F',
  KeyJ: 'J',
  KeyK: 'K',
  KeyL: 'L',
}
const held = new Set<string>()

function onKeyDown(event: KeyboardEvent): void {
  if (practiceOpen.value) return
  const target = event.target as HTMLElement | null
  if (target && target.closest('input, select, textarea, [contenteditable="true"]')) return
  const key = KEY_MAP[event.code]
  if (!key || held.has(event.code) || event.metaKey || event.ctrlKey || event.altKey) return
  held.add(event.code)
  playKey(key)
}

function onKeyUp(event: KeyboardEvent): void {
  held.delete(event.code)
}

onMounted(() => {
  void preloadAudioSamples()
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  if (downTimer) window.clearTimeout(downTimer)
})
</script>

<style scoped>
.legend-card {
  background: #fffdf7;
  border: 2px solid #f1e3cd;
  border-radius: 24px;
  box-shadow: 0 6px 0 rgba(206, 176, 132, 0.2), 0 14px 24px rgba(120, 96, 60, 0.06);
  padding: 16px 20px;
}
.legend-main {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 28px;
  align-items: center;
}
.pitch-strip {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.pitch-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 54px;
  padding: 7px 8px 5px;
  border-radius: 16px;
  background: var(--accent-soft);
  border: 2px solid #fff;
  box-shadow: 0 3px 0 rgba(196, 164, 118, 0.18);
  cursor: pointer;
  user-select: none;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.16s cubic-bezier(0.34, 1.56, 0.64, 1), border-color 0.15s;
}
.pitch-chip:hover {
  border-color: var(--accent);
  transform: translateY(-3px) rotate(-2deg);
}
.pitch-chip:active,
.pitch-chip.down {
  transform: scale(0.93);
  background: var(--accent);
  color: #fff;
}
.pitch-chip b {
  font-family: 'Baloo 2', var(--font-body);
  font-size: 23px;
  font-weight: 700;
  line-height: 1.1;
}
.pitch-chip b.gchord-label {
  color: #8a5f52;
}
.pitch-chip span {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--muted);
  line-height: 1.25;
}
.pitch-chip.down span {
  color: #fff;
}
.help {
  font-size: 12.5px;
  color: var(--muted);
  line-height: 1.95;
}
.help b {
  color: var(--ink);
}
.help code {
  background: #f9efe0;
  padding: 1px 7px;
  border-radius: 7px;
  color: #8a6f4a;
  font-family: 'Baloo 2', var(--font-body);
  font-weight: 700;
}
@media (max-width: 720px) {
  .legend-card {
    padding: 12px 14px;
    border-radius: 20px;
  }
  .legend-main {
    gap: 10px 16px;
  }
  .pitch-chip {
    min-width: 44px;
    padding: 5px 5px 4px;
    border-radius: 13px;
  }
  .pitch-chip b {
    font-size: 19px;
  }
}
</style>
