<template>
  <div class="category-page" :class="{ 'theme-guitar': isGuitar }">
    <header class="hero">
      <span class="hero-blob hb1" aria-hidden="true" />
      <span class="hero-blob hb2" aria-hidden="true" />
      <svg class="hero-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c1.1 7.2 4.8 10.9 12 12-7.2 1.1-10.9 4.8-12 12-1.1-7.2-4.8-10.9-12-12 7.2-1.1 10.9-4.8 12-12z" /></svg>
      <div class="hero-inner">
        <RouterLink class="backlink" :to="{ name: 'instrument', params: { inst } }">← 返回{{ meta.name }}</RouterLink>
        <div class="hero-kicker">{{ kicker }}</div>
        <h1>{{ pageTitle }}</h1>
        <div class="hero-sub">{{ subline }}</div>
      </div>
    </header>

    <div class="legendbar">
      <PitchLegend :instrument="inst" />
    </div>

    <main>
      <div class="toolbar">
        <input v-model="search" type="search" placeholder="搜索曲名、创作者、出处、标签…" autocomplete="off" />
        <button class="fbtn" :class="{ active: diff === 0 }" type="button" @click="diff = 0">全部难度</button>
        <button class="fbtn" :class="{ active: diff === 1 }" type="button" @click="diff = 1">入门</button>
        <button class="fbtn" :class="{ active: diff === 2 }" type="button" @click="diff = 2">进阶</button>
        <button class="fbtn" :class="{ active: diff === 3 }" type="button" @click="diff = 3">挑战</button>
        <span class="sort-group" role="group" aria-label="排序方式">
          <span class="sort-label">排序</span>
          <button class="fbtn" :class="{ active: sort === 'diff-asc' }" type="button" title="难度从低到高" @click="sort = 'diff-asc'">难度 ↑</button>
          <button class="fbtn" :class="{ active: sort === 'diff-desc' }" type="button" title="难度从高到低" @click="sort = 'diff-desc'">难度 ↓</button>
        </span>
        <select v-if="creatorOptions.length" v-model="creator" class="creator-select" aria-label="按歌手、作曲、制作人筛选">
          <option value="">全部创作者</option>
          <option v-for="name in creatorOptions" :key="name" :value="name">{{ name }}</option>
        </select>
        <button class="fbtn" :class="{ active: metroOn }" type="button" title="播放时每拍发出滴答声" @click="toggleMetronome">
          节拍器：{{ metroOn ? '开' : '关' }}
        </button>
        <span class="count">共 {{ filtered.length }} 首</span>
      </div>

      <ScoreCard v-for="song in filtered" :key="song.id + song.title" :song="song" @practice="openTrainer" />

      <div v-if="!filtered.length" class="empty">没有找到匹配的曲谱，换个关键词试试。</div>

      <SiteFooter />
    </main>

    <button class="fab" type="button" aria-label="打开节奏练习" @click="openTrainer()">
      <span class="fab-icon" aria-hidden="true">♪</span>
      <span>节奏练习</span>
    </button>

    <RhythmTrainer
      v-if="trainerOpen && trainerSong"
      :songs="filtered.length ? filtered : songs"
      :initial-song="trainerSong"
      @close="closeTrainer"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, watchEffect } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { Instrument, Song } from '../types/song'
import { FOLDER_LABEL, INSTRUMENT_META } from '../lib/constants'
import { folderKicker, folderTitle, songsByInstrument, songsInFolder } from '../composables/useLibrary'
import { metroOn, toggleMetronome } from '../composables/useMetronome'
import PitchLegend from '../components/PitchLegend.vue'
import ScoreCard from '../components/ScoreCard.vue'
import SiteFooter from '../components/SiteFooter.vue'
import RhythmTrainer from '../components/RhythmTrainer.vue'

const props = defineProps<{ all?: boolean }>()
const route = useRoute()
const router = useRouter()

const inst = computed<Instrument>(() => (route.params.inst === 'guitar' ? 'guitar' : 'recorder'))
const isGuitar = computed(() => inst.value === 'guitar')
const meta = computed(() => INSTRUMENT_META[inst.value])

const top = computed(() => String(route.params.top ?? ''))
const sub = computed(() => String(route.params.sub ?? ''))
const folder = computed(() => (props.all ? '' : `${top.value}/${sub.value}`))

const songs = computed(() => {
  if (props.all) return songsByInstrument(inst.value)
  return songsInFolder(inst.value, folder.value)
})

watchEffect(() => {
  if (props.all) return
  if (!FOLDER_LABEL[folder.value]) {
    void router.replace({ name: 'instrument', params: { inst: inst.value } })
  }
})

const pageTitle = computed(() => (props.all ? `${meta.value.name} · 全部曲谱` : folderTitle(folder.value)))
const kicker = computed(() => {
  if (props.all) return `星布谷地 · ${meta.value.name}`
  return folderKicker(meta.value.name, folder.value)
})

const subline = computed(() => {
  const suffix = isGuitar.value ? '七和弦伴奏谱' : '七音字母键位 A S D F J K L'
  return `共 ${songs.value.length} 首 · ${suffix}`
})

const search = ref('')
const diff = ref(0)
const creator = ref('')
type SortMode = 'diff-asc' | 'diff-desc'
const sort = ref<SortMode>('diff-asc')

const creatorOptions = computed(() => {
  const counts = new Map<string, number>()
  for (const song of songs.value) {
    if (!song.credit) continue
    counts.set(song.credit, (counts.get(song.credit) ?? 0) + 1)
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hans-CN'))
    .map(([name]) => name)
})

const trainerOpen = ref(false)
const trainerSong = ref<Song | null>(null)

function openTrainer(song?: Song): void {
  const list = filtered.value.length ? filtered.value : songs.value
  trainerSong.value = song ?? list[0] ?? null
  if (trainerSong.value) trainerOpen.value = true
}

function closeTrainer(): void {
  trainerOpen.value = false
}

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = songs.value.filter((song) => {
    if (diff.value !== 0 && song.difficulty !== diff.value) return false
    if (creator.value && song.credit !== creator.value) return false
    if (!q) return true
    const hay = `${song.title} ${song.subtitle} ${song.credit ?? ''} ${song.tags.join(' ')} ${song.notes}`.toLowerCase()
    return q.split(/\s+/).every((word) => hay.includes(word))
  })
  const sorted = [...list]
  if (sort.value === 'diff-desc') sorted.sort((a, b) => b.difficulty - a.difficulty)
  else sorted.sort((a, b) => a.difficulty - b.difficulty)
  return sorted
})

watch(
  () => route.fullPath,
  () => {
    search.value = ''
    diff.value = 0
    creator.value = ''
    sort.value = 'diff-asc'
  },
)
</script>

<style scoped>
.category-page {
  --bg: #fff8ea;
  --paper: #fffdf7;
  --ink: #4b4037;
  --muted: #9b8e7c;
  --line: #f1e3cd;
  --accent: #2f8f72;
  --accent-dark: #246e58;
  --accent-soft: #e3f5eb;
  --gold: #e9a23b;
  --hero-a: #2f8f72;
  --hero-b: #c9eedd;
  --hero-c: #fff1cf;
  min-height: 100vh;
  background: var(--bg);
  color: var(--ink);
}
.category-page.theme-guitar {
  --accent: #d9785a;
  --accent-dark: #b6583d;
  --accent-soft: #ffeadf;
  --hero-a: #d9785a;
  --hero-b: #ffd7bf;
  --hero-c: #fff0c9;
  --bg: #fff8ea;
}
.hero {
  position: relative;
  overflow: hidden;
  color: var(--ink);
  background: linear-gradient(180deg, var(--hero-b) 0%, var(--bg) 100%);
  padding: 26px 20px 44px;
}
.hero-blob {
  position: absolute;
  border-radius: 50%;
  background: var(--hero-c);
  opacity: 0.8;
  pointer-events: none;
}
.hero-blob.hb1 {
  width: 260px;
  height: 260px;
  right: -60px;
  top: -110px;
}
.hero-blob.hb2 {
  width: 160px;
  height: 160px;
  left: 36%;
  bottom: -90px;
  opacity: 0.5;
}
.hero-star {
  position: absolute;
  width: 22px;
  top: 54px;
  right: 16%;
  fill: #ffcf5c;
  opacity: 0.9;
  pointer-events: none;
}
.hero-inner {
  max-width: 1120px;
  margin: 0 auto;
  position: relative;
  z-index: 1;
}
.backlink {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--accent);
  text-decoration: none;
  font-size: 13px;
  font-weight: 700;
  background: #fffdf7;
  border: 2px solid var(--line);
  padding: 6px 14px;
  border-radius: 999px;
  box-shadow: 0 3px 0 rgba(196, 164, 118, 0.22);
  transition: transform 0.15s;
}
.backlink:hover {
  transform: translateY(-2px);
}
.hero-kicker {
  margin-top: 20px;
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 2px;
  color: var(--accent);
  opacity: 0.75;
}
.hero h1 {
  margin: 4px 0 6px;
  font-family: var(--font-cute);
  font-weight: 400;
  font-size: clamp(30px, 4.4vw, 46px);
  letter-spacing: 2px;
  line-height: 1.2;
  text-shadow: 0 2px 0 #fffdf7;
}
.hero-sub {
  font-size: 13.5px;
  color: #7e6f5e;
}
.legendbar {
  max-width: 1120px;
  margin: -24px auto 0;
  padding: 0 20px;
  position: relative;
  z-index: 2;
}
main {
  max-width: 1120px;
  margin: 0 auto;
  padding: 22px 20px 70px;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 18px;
}
.toolbar input {
  flex: 1 1 220px;
  min-width: 170px;
  padding: 9px 16px;
  border: 2px solid var(--line);
  border-radius: 999px;
  font-size: 14px;
  background: var(--paper);
  color: var(--ink);
  outline: none;
  box-shadow: 0 3px 0 rgba(196, 164, 118, 0.16);
}
.toolbar input::placeholder {
  color: #b6a892;
}
.toolbar input:focus,
.creator-select:focus {
  border-color: var(--accent);
  box-shadow: 0 3px 0 var(--accent-soft);
  outline: none;
}
.sort-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.sort-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  margin-right: 2px;
}
.creator-select {
  padding: 7px 14px;
  border: 2px solid var(--line);
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  background: var(--paper);
  color: var(--ink);
  cursor: pointer;
  box-shadow: 0 3px 0 rgba(196, 164, 118, 0.16);
}
.fbtn {
  padding: 7px 14px;
  border: 2px solid var(--line);
  border-radius: 999px;
  background: var(--paper);
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 3px 0 rgba(196, 164, 118, 0.16);
  transition: transform 0.15s, border-color 0.15s, background 0.15s;
}
.fbtn:hover {
  border-color: var(--accent);
  transform: translateY(-1px);
}
.fbtn.active {
  background: var(--accent);
  color: #fff;
  border-color: var(--accent);
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.16);
}
.count {
  color: var(--muted);
  font-size: 13px;
  font-weight: 600;
  margin-left: auto;
  white-space: nowrap;
}
.empty {
  text-align: center;
  color: var(--muted);
  padding: 40px 0;
  font-family: var(--font-cute);
  font-size: 18px;
}
.fab {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 60;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 11px 18px 11px 12px;
  border-radius: 999px;
  border: 2px solid #fff;
  background: var(--accent);
  color: #fff;
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.5px;
  cursor: pointer;
  box-shadow: 0 5px 0 rgba(0, 0, 0, 0.18), 0 12px 22px rgba(60, 40, 20, 0.16);
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s;
}
.fab:hover {
  transform: translateY(-3px) rotate(-1.5deg);
}
.fab:active {
  transform: translateY(1px);
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.18);
}
.fab-icon {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.24);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: 'Baloo 2', var(--font-body);
  font-size: 17px;
  font-weight: 700;
}
@media (max-width: 720px) {
  .hero {
    padding: 20px 14px 36px;
  }
  .legendbar {
    padding: 0 12px;
    margin-top: -18px;
  }
  main {
    padding: 16px 12px 46px;
  }
  .fab {
    right: 14px;
    bottom: 16px;
    padding: 9px 15px 9px 10px;
    font-size: 13px;
  }
}
</style>
