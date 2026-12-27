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
      <template v-if="focusSong">
        <div class="focus-banner">
          <div class="focus-info">
            <span class="focus-tag">已定位曲谱</span>
            <b class="focus-name">{{ focusSong.title }}</b>
            <span v-if="focusSong.credit" class="focus-credit">{{ focusSong.credit }}</span>
          </div>
          <button class="fbtn" type="button" @click="showAllInFolder">查看本分类全部曲谱 →</button>
        </div>
      </template>
      <template v-else>
      <div class="toolbar">
        <div class="search-wrap">
          <input
            v-model="search"
            type="search"
            placeholder="搜索本分类曲名、拼音/首字母、创作者、标签…"
            autocomplete="off"
            aria-label="搜索曲谱"
          />
          <button v-if="search" class="search-clear" type="button" aria-label="清除搜索" @click="search = ''">✕</button>
        </div>
        <div class="filters" role="group" aria-label="筛选与排序">
          <button class="fbtn" :class="{ active: diff === 0 }" type="button" @click="diff = 0">全部难度</button>
          <button class="fbtn" :class="{ active: diff === 1 }" type="button" @click="diff = 1">入门</button>
          <button class="fbtn" :class="{ active: diff === 2 }" type="button" @click="diff = 2">进阶</button>
          <button class="fbtn" :class="{ active: diff === 3 }" type="button" @click="diff = 3">挑战</button>
          <select v-model="sort" class="creator-select sort-select" aria-label="排序方式">
            <option v-for="option in SORT_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
          <select v-if="creatorOptions.length" v-model="creator" class="creator-select" aria-label="按歌手、作曲、制作人筛选">
            <option value="">全部创作者</option>
            <option v-for="name in creatorOptions" :key="name" :value="name">{{ name }}</option>
          </select>
          <button class="fbtn" :class="{ active: metroOn }" type="button" title="播放时每拍发出滴答声" @click="toggleMetronome">
            节拍器：{{ metroOn ? '开' : '关' }}
          </button>
          <button
            v-if="hasActiveFilters"
            class="fbtn copy-btn"
            :class="{ active: copyState === 'ok', failed: copyState === 'fail' }"
            type="button"
            title="把当前搜索与筛选条件复制成可分享的链接"
            @click="copyLink"
          >
            {{ copyState === 'ok' ? '已复制链接 ✓' : copyState === 'fail' ? '复制失败' : '复制筛选链接' }}
          </button>
        </div>
        <span class="count">{{ countText }}</span>
      </div>

      <div v-if="tagOptions.length" class="tag-row" role="group" aria-label="按标签快速筛选">
        <span class="tag-label">标签</span>
        <button
          v-for="[tagName, tagCount] in tagOptions"
          :key="tagName"
          class="tag-chip"
          :class="{ active: tag === tagName }"
          type="button"
          :aria-pressed="tag === tagName"
          @click="tag = tag === tagName ? '' : tagName"
        >
          {{ tagName }}<em>{{ tagCount }}</em>
        </button>
      </div>

      </template>

      <ScoreCard
        v-for="song in filtered"
        :key="song.id + song.title"
        :id="song.id === focusSongId ? 'focus-song' : undefined"
        :song="song"
        :search-tokens="tokens"
        :start-expanded="song.id === focusSongId"
        @practice="openTrainer"
      />

      <div v-if="!filtered.length" class="empty">
        <p>没有找到匹配的曲谱，换个关键词试试。</p>
        <button class="fbtn" type="button" @click="clearFilters">清除搜索与筛选</button>
      </div>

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
import { computed, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { Instrument, Song } from '../types/song'
import { FOLDER_LABEL, INSTRUMENT_META } from '../lib/constants'
import { folderKicker, folderTitle, songsByInstrument, songsInFolder } from '../composables/useLibrary'
import { metroOn, toggleMetronome } from '../composables/useMetronome'
import { matchesSong, tokenize } from '../lib/search'
import { stopAll } from '../lib/audio'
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
const focusSongId = ref('')
const diff = ref(0)
const creator = ref('')
const tag = ref('')
const SORT_OPTIONS = [
  { value: 'default', label: '排序：默认推荐' },
  { value: 'diff-asc', label: '排序：难度 低 → 高' },
  { value: 'diff-desc', label: '排序：难度 高 → 低' },
  { value: 'bpm-asc', label: '排序：BPM 慢 → 快' },
  { value: 'bpm-desc', label: '排序：BPM 快 → 慢' },
  { value: 'bars-asc', label: '排序：小节 少 → 多' },
  { value: 'bars-desc', label: '排序：小节 多 → 少' },
] as const
type SortMode = (typeof SORT_OPTIONS)[number]['value']
const sort = ref<SortMode>('diff-asc')
const copyState = ref<'' | 'ok' | 'fail'>('')
let copyTimer = 0

const tokens = computed(() => tokenize(search.value))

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

const tagOptions = computed(() => {
  const counts = new Map<string, number>()
  for (const song of songs.value) {
    for (const item of song.tags) counts.set(item, (counts.get(item) ?? 0) + 1)
  }
  const list = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hans-CN'))
    .slice(0, 10)
  if (tag.value && !list.some(([name]) => name === tag.value)) {
    const count = counts.get(tag.value)
    if (count) list.unshift([tag.value, count])
  }
  return list
})

function parseDiff(value: unknown): number {
  const raw = Array.isArray(value) ? value[0] : value
  const n = Number(raw)
  return n === 1 || n === 2 || n === 3 ? n : 0
}

function parseSort(value: unknown): SortMode {
  const raw = Array.isArray(value) ? value[0] : value
  return SORT_OPTIONS.some((option) => option.value === raw) ? (raw as SortMode) : 'diff-asc'
}

function queryValue(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/** 从 URL query 恢复筛选状态，保证刷新与分享链接可还原 */
function readQuery(): void {
  const q = route.query
  search.value = queryValue(q.q)
  diff.value = parseDiff(q.diff)
  creator.value = queryValue(q.creator)
  tag.value = queryValue(q.tag)
  sort.value = parseSort(q.sort)
  focusSongId.value = queryValue(q.song)
  if (creator.value && !creatorOptions.value.includes(creator.value)) creator.value = ''
}

readQuery()

let queryTimer = 0

function buildQuery(): Record<string, string> {
  const query: Record<string, string> = {}
  const q = search.value.trim()
  if (q) query.q = q
  if (diff.value) query.diff = String(diff.value)
  if (creator.value) query.creator = creator.value
  if (tag.value) query.tag = tag.value
  if (sort.value !== 'diff-asc') query.sort = sort.value
  if (focusSongId.value) query.song = focusSongId.value
  return query
}

/** 把当前筛选状态写回 URL（使用 replace 不污染历史记录） */
async function syncQuery(): Promise<void> {
  if (queryTimer) {
    window.clearTimeout(queryTimer)
    queryTimer = 0
  }
  const query = buildQuery()
  const cur = route.query
  const same =
    (cur.q ?? '') === (query.q ?? '') &&
    (cur.diff ?? '') === (query.diff ?? '') &&
    (cur.creator ?? '') === (query.creator ?? '') &&
    (cur.tag ?? '') === (query.tag ?? '') &&
    (cur.sort ?? '') === (query.sort ?? '') &&
    (cur.song ?? '') === (query.song ?? '')
  if (same) return
  await router.replace({ path: route.path, query })
}

function buildShareUrl(): string {
  const resolved = router.resolve({ path: route.path, query: buildQuery() })
  const hashIndex = resolved.href.indexOf('#')
  const hash = hashIndex >= 0 ? resolved.href.slice(hashIndex) : resolved.href
  return window.location.href.split('#')[0] + hash
}

function markCopyState(state: 'ok' | 'fail'): void {
  copyState.value = state
  if (copyTimer) window.clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => {
    copyState.value = ''
  }, 1800)
}

watch([diff, creator, tag, sort], () => {
  void syncQuery()
})
watch(search, () => {
  if (queryTimer) window.clearTimeout(queryTimer)
  queryTimer = window.setTimeout(() => {
    void syncQuery()
  }, 220)
})

const hasActiveFilters = computed(
  () =>
    !!search.value.trim() ||
    diff.value !== 0 ||
    !!creator.value ||
    !!tag.value ||
    sort.value !== 'diff-asc' ||
    !!focusSongId.value,
)

function copyLink(): void {
  const url = buildShareUrl()
  void syncQuery()
  const fallback = (): void => {
    let ok = false
    try {
      const input = document.createElement('textarea')
      input.value = url
      input.setAttribute('readonly', '')
      input.style.position = 'fixed'
      input.style.opacity = '0'
      document.body.appendChild(input)
      input.select()
      ok = document.execCommand('copy')
      document.body.removeChild(input)
    } catch {
      ok = false
    }
    markCopyState(ok ? 'ok' : 'fail')
  }
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    // 在点击手势内同步发起写入，避免 await 之后丢失浏览器的用户激活状态
    navigator.clipboard.writeText(url).then(
      () => markCopyState('ok'),
      () => fallback(),
    )
  } else {
    fallback()
  }
}

function clearFilters(): void {
  search.value = ''
  diff.value = 0
  creator.value = ''
  tag.value = ''
  sort.value = 'diff-asc'
  focusSongId.value = ''
  if (queryTimer) {
    window.clearTimeout(queryTimer)
    queryTimer = 0
  }
  const hasQuery =
    route.query.q ||
    route.query.diff ||
    route.query.creator ||
    route.query.tag ||
    route.query.sort ||
    route.query.song
  if (hasQuery) {
    void router.replace({ path: route.path, query: {} })
  }
}

const focusSong = computed(() => {
  const id = focusSongId.value
  if (!id) return null
  return songs.value.find((song) => song.id === id) ?? null
})

let focusScrollTimer = 0

function scrollToFocusSong(): void {
  if (!focusSong.value) return
  // 等路由滚动复位完成后再定位，避免被 scrollBehavior 的 top: 0 覆盖
  if (focusScrollTimer) window.clearTimeout(focusScrollTimer)
  focusScrollTimer = window.setTimeout(() => {
    focusScrollTimer = 0
    const card = document.getElementById('focus-song')
    if (!card) return
    const header = document.querySelector<HTMLElement>('.site-header')
    const offset = (header?.getBoundingClientRect().height ?? 0) + 14
    const top = card.getBoundingClientRect().top + window.scrollY - offset
    window.scrollTo({ top: Math.max(0, top) })
  }, 60)
}

function showAllInFolder(): void {
  focusSongId.value = ''
  void syncQuery()
}

const trainerOpen = ref(false)
const trainerSong = ref<Song | null>(null)

function openTrainer(song?: Song): void {
  const list = filtered.value.length ? filtered.value : songs.value
  trainerSong.value = song ?? list[0] ?? null
  if (trainerSong.value) {
    // 打开节奏练习前先停掉背景中正在播放的曲谱
    stopAll()
    trainerOpen.value = true
  }
}

function closeTrainer(): void {
  trainerOpen.value = false
}

const countText = computed(() =>
  filtered.value.length === songs.value.length
    ? `共 ${songs.value.length} 首`
    : `筛出 ${filtered.value.length} / ${songs.value.length} 首`,
)

const filtered = computed(() => {
  if (focusSong.value) return [focusSong.value]
  const words = tokens.value
  const list = songs.value.filter((song) => {
    if (diff.value !== 0 && song.difficulty !== diff.value) return false
    if (creator.value && song.credit !== creator.value) return false
    if (tag.value && !song.tags.includes(tag.value)) return false
    if (words.length && !matchesSong(song, words)) return false
    return true
  })
  const sorted = [...list]
  if (sort.value === 'diff-desc') sorted.sort((a, b) => b.difficulty - a.difficulty)
  else if (sort.value === 'diff-asc') sorted.sort((a, b) => a.difficulty - b.difficulty)
  else if (sort.value === 'bpm-asc') sorted.sort((a, b) => a.bpm - b.bpm)
  else if (sort.value === 'bpm-desc') sorted.sort((a, b) => b.bpm - a.bpm)
  else if (sort.value === 'bars-asc') sorted.sort((a, b) => a.bars - b.bars)
  else if (sort.value === 'bars-desc') sorted.sort((a, b) => b.bars - a.bars)
  return sorted
})

const practiceRequest = queryValue(route.query.practice)

// 只在路径参数变化时（切换分类 / 全部曲谱）重新读取 query；query 自身变化不重置
watch(
  () => route.path,
  () => {
    readQuery()
  },
)

// 同一分类内从全局搜索定位到另一首曲谱时，路径不变但 song 参数变化
watch(
  () => route.query.song,
  (value) => {
    const next = typeof value === 'string' ? value : Array.isArray(value) ? String(value[0] ?? '') : ''
    if (next === focusSongId.value) return
    focusSongId.value = next
    scrollToFocusSong()
  },
)

onMounted(() => {
  if (practiceRequest) {
    const target = songsByInstrument(inst.value).find((song) => song.id === practiceRequest)
    if (target) openTrainer(target)
    const query = { ...route.query }
    delete query.practice
    void router.replace({ path: route.path, query })
  }
  if (focusSong.value) scrollToFocusSong()
})
onBeforeUnmount(() => {
  if (queryTimer) window.clearTimeout(queryTimer)
  if (copyTimer) window.clearTimeout(copyTimer)
  if (focusScrollTimer) window.clearTimeout(focusScrollTimer)
})
</script>

<style scoped>
.category-page {
  --bg: #fff8ea;
  --paper: #fffdf7;
  --ink: #4b4037;
  --muted: #7a6c59;
  --line: #f1e3cd;
  --accent: #2f8f72;
  --accent-dark: #246e58;
  --accent-soft: #e3f5eb;
  --gold: #e9a23b;
  --hero-a: #2f8f72;
  --hero-b: #c9eedd;
  --hero-c: #fff1cf;
  min-height: 100vh;
  min-height: 100dvh;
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
  padding: calc(26px + var(--safe-top)) calc(20px + var(--safe-right)) 44px calc(20px + var(--safe-left));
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
  padding: 0 calc(20px + var(--safe-right)) 0 calc(20px + var(--safe-left));
  position: relative;
  z-index: 2;
}
main {
  max-width: 1120px;
  margin: 0 auto;
  padding: 22px calc(20px + var(--safe-right)) calc(70px + var(--safe-bottom)) calc(20px + var(--safe-left));
}
.focus-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 0 0 16px;
  padding: 10px 14px;
  background: var(--paper);
  border: 2px solid var(--line);
  border-radius: 16px;
  box-shadow: 0 3px 0 rgba(196, 164, 118, 0.16);
}
.focus-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.focus-tag {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-dark);
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
}
.focus-name {
  font-family: var(--font-cute);
  font-size: 18px;
  font-weight: 400;
  color: var(--ink);
  line-height: 1.3;
}
.focus-credit {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 18px;
}
.search-wrap {
  position: relative;
  flex: 1 1 240px;
  min-width: 0;
  display: flex;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.search-clear {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: none;
  background: #f1e3cd;
  color: #6f6252;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.search-clear:hover {
  background: #e6d3b5;
}
.toolbar input {
  width: 100%;
  min-width: 170px;
  padding: 9px 40px 9px 16px;
  border: 2px solid var(--line);
  border-radius: 999px;
  font-size: 14px;
  background: var(--paper);
  color: var(--ink);
  outline: none;
  box-shadow: 0 3px 0 rgba(196, 164, 118, 0.16);
}
.toolbar input::placeholder {
  color: #9c8e7a;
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
.empty p {
  margin: 0 0 14px;
}
.fab {
  position: fixed;
  right: calc(24px + var(--safe-right));
  bottom: calc(24px + var(--safe-bottom));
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

.tag-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin: -6px 0 18px;
}
.tag-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  margin-right: 2px;
}
.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 11px 4px 12px;
  border-radius: 999px;
  border: 1.5px solid var(--line);
  background: var(--paper);
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.15s, border-color 0.15s, transform 0.15s;
}
.tag-chip em {
  font-style: normal;
  font-size: 10.5px;
  color: var(--muted);
  font-family: 'Baloo 2', var(--font-body);
  font-weight: 700;
}
.tag-chip:hover {
  border-color: var(--accent);
  transform: translateY(-1px);
}
.tag-chip.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
.tag-chip.active em {
  color: rgba(255, 255, 255, 0.85);
}
.copy-btn.active {
  background: var(--gold);
  border-color: var(--gold);
  color: #fff;
}
.copy-btn.failed {
  background: #ffe9e4;
  border-color: #f3b3a6;
  color: #c4573f;
}
@media (max-width: 720px) {
  .hero {
    padding: calc(20px + var(--safe-top)) calc(14px + var(--safe-right)) 36px calc(14px + var(--safe-left));
  }
  .legendbar {
    padding: 0 calc(12px + var(--safe-right)) 0 calc(12px + var(--safe-left));
    margin-top: -18px;
  }
  main {
    padding: 16px calc(12px + var(--safe-right)) calc(46px + var(--safe-bottom)) calc(12px + var(--safe-left));
  }
  .fab {
    right: calc(14px + var(--safe-right));
    bottom: calc(16px + var(--safe-bottom));
    padding: 9px 15px 9px 10px;
    font-size: 13px;
  }
  .search-wrap {
    flex-basis: 100%;
  }
  .filters {
    flex-wrap: nowrap;
    overflow-x: auto;
    width: 100%;
    padding: 2px 2px 6px;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .filters::-webkit-scrollbar {
    display: none;
  }
  .filters > * {
    flex: none;
  }
  .count {
    margin-left: 0;
  }
}

  .tag-row {
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-bottom: 6px;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .tag-row::-webkit-scrollbar {
    display: none;
  }
  .tag-row > * {
    flex: none;
  }
</style>
