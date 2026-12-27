<template>
  <div class="search-page">
    <header class="search-hero">
      <div class="hero-inner">
        <div class="hero-kicker">SEARCH · 全站搜索</div>
        <h1>
          <template v-if="q">搜索「{{ q }}」</template>
          <template v-else>搜索曲谱</template>
        </h1>
        <p v-if="q" class="hero-sub">
          共找到 {{ results.length }} 首曲谱（竖笛 {{ counts.recorder }} · 吉他 {{ counts.guitar }}）
        </p>
        <p v-else class="hero-sub">
          在顶部搜索框输入曲名、拼音 / 首字母、歌手或标签，同时搜索竖笛与吉他全部曲谱。
        </p>
      </div>
    </header>

    <main class="search-main">
      <template v-if="results.length">
        <div class="filter-row" role="group" aria-label="按乐器筛选搜索结果">
          <button
            v-for="option in filterOptions"
            :key="option.value"
            class="filter-chip"
            :class="{ active: filter === option.value }"
            type="button"
            :aria-pressed="filter === option.value"
            @click="filter = option.value"
          >
            {{ option.label }}<em>{{ option.count }}</em>
          </button>
          <span class="filter-hint">修改顶部搜索框后按 Enter 可重新搜索</span>
        </div>

        <ul v-if="visibleResults.length" class="result-list">
          <li
            v-for="song in visibleResults"
            :key="song.id"
            class="result-card"
            :class="song.instrument"
          >
            <div class="result-main">
              <h2 class="result-title">
                <RouterLink class="result-title-link" :to="songLink(song)">
                  <HighlightText
                    :text="song.title"
                    :tokens="tokens"
                    :title-chars="titlePinyin(song.id)"
                  />
                </RouterLink>
                <span v-if="song.credit" class="result-credit">
                  <HighlightText :text="song.credit" :tokens="tokens" />
                </span>
              </h2>
              <p v-if="song.subtitle" class="result-sub">
                <HighlightText :text="song.subtitle" :tokens="tokens" />
              </p>
              <div class="result-meta">
                <span class="inst-pill" :class="song.instrument">
                  {{ song.instrument === 'guitar' ? '吉他' : '竖笛' }}
                </span>
                <span class="mini-pill">{{ folderTitle(song.folder) }}</span>
                <span class="mini-pill bpm">{{ song.bpm }} BPM</span>
                <span v-if="song.key" class="mini-pill key">Key: {{ song.key }}</span>
                <span class="mini-pill" :class="`d${song.difficulty}`">
                  {{ DIFF_LABEL[song.difficulty] || '进阶' }}
                </span>
                <span class="mini-pill">{{ song.bars }} 小节</span>
              </div>
              <div v-if="song.tags.length" class="result-tags">
                <span v-for="tag in song.tags" :key="tag" class="tag-pill">
                  <HighlightText :text="tag" :tokens="tokens" />
                </span>
              </div>
            </div>
            <div class="result-actions">
              <RouterLink class="act primary" :to="songLink(song)">打开谱面</RouterLink>
              <button class="act" type="button" @click="openTrainer(song)">节奏练习</button>
            </div>
          </li>
        </ul>

        <div v-else class="empty-card">
          <p>{{ filterLabel }}分类下没有匹配「{{ q }}」的曲谱。</p>
          <button class="empty-btn" type="button" @click="filter = 'all'">查看全部 {{ results.length }} 条结果</button>
        </div>
      </template>

      <div v-else-if="q" class="empty-card">
        <div class="empty-mark" aria-hidden="true">♪</div>
        <p class="empty-title">没有找到匹配「{{ q }}」的曲谱</p>
        <p class="empty-tip">试试曲名关键词、拼音全拼 / 首字母（如 huahai / hh）、歌手名或标签。</p>
        <RouterLink class="empty-btn" :to="{ name: 'landing' }">返回首页</RouterLink>
      </div>

      <div v-else class="empty-card">
        <div class="empty-mark" aria-hidden="true">♪</div>
        <p class="empty-title">搜点什么吧</p>
        <p class="empty-tip">在顶部搜索框输入关键词，会实时出现曲谱联想；按 Enter 或「查看全部」进入本页查看全部结果。</p>
        <RouterLink class="empty-btn" :to="{ name: 'landing' }">返回首页</RouterLink>
      </div>

      <section
        v-if="(!q || !results.length) && tagSuggestions.length"
        class="tag-suggest"
        aria-label="热门搜索标签"
      >
        <span class="tag-suggest-label">热门标签</span>
        <RouterLink
          v-for="[tagName, count] in tagSuggestions"
          :key="tagName"
          class="tag-chip"
          :to="{ name: 'search', query: { q: tagName } }"
        >
          {{ tagName }}<em>{{ count }}</em>
        </RouterLink>
      </section>

      <SiteFooter />
    </main>

    <RhythmTrainer
      v-if="trainerOpen && trainerSong"
      :songs="trainerSongs"
      :initial-song="trainerSong"
      @close="trainerOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import type { Instrument, Song } from '../types/song'
import { DIFF_LABEL } from '../lib/constants'
import { searchSongs, titlePinyin, tokenize } from '../lib/search'
import { folderTitle, SONGS, songsByInstrument } from '../composables/useLibrary'
import HighlightText from '../components/HighlightText.vue'
import RhythmTrainer from '../components/RhythmTrainer.vue'
import SiteFooter from '../components/SiteFooter.vue'

type FilterValue = 'all' | Instrument

const route = useRoute()

const q = computed(() => {
  const raw = route.query.q
  const value = Array.isArray(raw) ? raw[0] : raw
  return typeof value === 'string' ? value.trim() : ''
})

const tokens = computed(() => tokenize(q.value))
const results = computed(() => searchSongs(SONGS, q.value))

const counts = computed(() => ({
  all: results.value.length,
  recorder: results.value.filter((song) => song.instrument === 'recorder').length,
  guitar: results.value.filter((song) => song.instrument === 'guitar').length,
}))

const filter = ref<FilterValue>('all')
const filterOptions = computed(() => [
  { value: 'all' as const, label: '全部', count: counts.value.all },
  { value: 'recorder' as const, label: '竖笛', count: counts.value.recorder },
  { value: 'guitar' as const, label: '吉他', count: counts.value.guitar },
])
const filterLabel = computed(
  () => filterOptions.value.find((option) => option.value === filter.value)?.label ?? '全部',
)

const visibleResults = computed(() =>
  filter.value === 'all'
    ? results.value
    : results.value.filter((song) => song.instrument === filter.value),
)

watch(q, () => {
  filter.value = 'all'
})

const tagSuggestions = (() => {
  const tally = new Map<string, number>()
  for (const song of SONGS) {
    for (const tag of song.tags) tally.set(tag, (tally.get(tag) ?? 0) + 1)
  }
  return Array.from(tally.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hans-CN'))
    .slice(0, 10)
})()

function songLink(song: Song): RouteLocationRaw {
  const [top, sub] = song.folder.split('/')
  return {
    name: 'category',
    params: { inst: song.instrument, top: top ?? '', sub: sub ?? '' },
    query: { song: song.id },
  }
}

const trainerOpen = ref(false)
const trainerSong = ref<Song | null>(null)
const trainerSongs = computed(() =>
  trainerSong.value ? songsByInstrument(trainerSong.value.instrument) : [],
)

function openTrainer(song: Song): void {
  trainerSong.value = song
  trainerOpen.value = true
}
</script>

<style scoped>
.search-page {
  min-height: 100vh;
  min-height: 100dvh;
  background: #fff8ea;
  color: #4b4037;
}
.search-hero {
  position: relative;
  overflow: hidden;
  padding: calc(22px + var(--safe-top)) calc(20px + var(--safe-right)) 30px calc(20px + var(--safe-left));
  background: linear-gradient(180deg, #e7f7ef 0%, #fff8ea 100%);
}
.hero-inner {
  max-width: 960px;
  margin: 0 auto;
}
.hero-kicker {
  font-family: 'Baloo 2', var(--font-body);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #2f8f72;
  opacity: 0.8;
}
.search-hero h1 {
  margin: 4px 0 6px;
  font-family: var(--font-cute);
  font-weight: 400;
  font-size: clamp(26px, 3.6vw, 38px);
  letter-spacing: 1.5px;
  line-height: 1.25;
  color: #3a7f63;
  text-shadow: 0 2px 0 #fffdf7;
  word-break: break-word;
}
.hero-sub {
  margin: 0;
  font-size: 13.5px;
  color: #7a6c59;
}
.search-main {
  max-width: 960px;
  margin: 0 auto;
  padding: 0 calc(20px + var(--safe-right)) 46px calc(20px + var(--safe-left));
}
.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 4px 0 16px;
}
.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border: 2px solid #f1e3cd;
  border-radius: 999px;
  background: #fffdf7;
  color: #5f5346;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 2px 0 rgba(196, 164, 118, 0.16);
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.filter-chip em {
  font-style: normal;
  font-size: 11px;
  opacity: 0.7;
}
.filter-chip:hover {
  border-color: #2f8f72;
  color: #246e58;
}
.filter-chip.active {
  background: #2f8f72;
  border-color: #2f8f72;
  color: #fff;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.16);
}
.filter-hint {
  margin-left: auto;
  font-size: 11.5px;
  color: #8a7b68;
}
.result-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.result-card {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px;
  background: #fffdf7;
  border: 2px solid #f3e6d2;
  border-radius: 20px;
  box-shadow: 0 4px 0 rgba(206, 176, 132, 0.16), 0 10px 20px rgba(120, 96, 60, 0.05);
  transition: border-color 0.15s, transform 0.15s;
}
.result-card:hover {
  border-color: #cfe7da;
  transform: translateY(-1px);
}
.result-card.guitar:hover {
  border-color: #f2cdb8;
}
.result-main {
  min-width: 0;
  flex: 1;
}
.result-title {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  font-family: var(--font-cute);
  font-weight: 400;
  font-size: clamp(19px, 2vw, 23px);
  letter-spacing: 0.5px;
  line-height: 1.3;
  color: #4b4037;
}
.result-title-link {
  color: inherit;
  text-decoration: none;
}
.result-title-link:hover {
  color: #2f8f72;
}
.result-credit {
  font-family: var(--font-body);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0;
  color: #7a6c59;
  background: #f7efe2;
  border-radius: 999px;
  padding: 1px 9px 2px;
  white-space: nowrap;
}
.result-sub {
  margin: 3px 0 0;
  font-size: 12.5px;
  color: #7a6c59;
  line-height: 1.55;
}
.result-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
}
.inst-pill {
  padding: 2px 9px;
  border-radius: 999px;
  background: #e3f5eb;
  color: #246e58;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}
.inst-pill.guitar {
  background: #ffeadf;
  color: #b6583d;
}
.mini-pill {
  padding: 2px 9px;
  border-radius: 999px;
  background: #f7efe2;
  color: #7a6c59;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.mini-pill.bpm {
  background: #fff2c9;
  color: #8a6210;
}
.mini-pill.key {
  background: #e8efff;
  color: #3a579c;
}
.mini-pill.d1 {
  background: #e3f5eb;
  color: #246e58;
}
.mini-pill.d2 {
  background: #e8f3fc;
  color: #336f9c;
}
.mini-pill.d3 {
  background: #ffe9df;
  color: #ad4f32;
}
.result-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.tag-pill {
  padding: 1px 8px;
  border-radius: 8px;
  background: #fbf4e6;
  border: 1px solid #f0e2c9;
  color: #7a6c59;
  font-size: 11px;
  line-height: 1.7;
}
.result-actions {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 2px;
}
.act {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 7px 15px;
  border: 2px solid #e8d7bd;
  border-radius: 999px;
  background: #fffdf7;
  color: #5f5346;
  font-size: 12.5px;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, transform 0.15s;
}
.act:hover {
  border-color: #2f8f72;
  color: #246e58;
  transform: translateY(-1px);
}
.act.primary {
  background: #2f8f72;
  border-color: #2f8f72;
  color: #fff;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.16);
}
.act.primary:hover {
  filter: brightness(1.06);
  color: #fff;
}
.empty-card {
  text-align: center;
  padding: 38px 20px;
  background: #fffdf7;
  border: 2px dashed #eadbc3;
  border-radius: 22px;
}
.empty-card p {
  margin: 0 0 10px;
  font-size: 14px;
  color: #7a6c59;
}
.empty-mark {
  width: 56px;
  height: 56px;
  margin: 0 auto 12px;
  border-radius: 50%;
  background: #e3f5eb;
  color: #2f8f72;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Baloo 2', var(--font-body);
  font-size: 28px;
  font-weight: 700;
}
.empty-card .empty-title {
  margin-bottom: 6px;
  font-family: var(--font-cute);
  font-size: 20px;
  color: #4b4037;
}
.empty-card .empty-tip {
  margin-bottom: 16px;
  font-size: 12.5px;
  color: #8a7b68;
  line-height: 1.7;
}
.empty-btn {
  display: inline-flex;
  align-items: center;
  padding: 8px 18px;
  border: 2px solid #2f8f72;
  border-radius: 999px;
  background: #2f8f72;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.16);
}
.empty-btn:hover {
  filter: brightness(1.06);
}
.tag-suggest {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 20px;
}
.tag-suggest-label {
  font-size: 12px;
  font-weight: 700;
  color: #7a6c59;
}
.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border: 1.5px solid #f0e2c9;
  border-radius: 999px;
  background: #fffdf7;
  color: #5f5346;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.tag-chip em {
  font-style: normal;
  font-size: 10.5px;
  color: #9c8e7a;
}
.tag-chip:hover {
  border-color: #2f8f72;
  background: #eef7f1;
  color: #246e58;
}
@media (max-width: 720px) {
  .search-hero {
    padding: calc(18px + var(--safe-top)) calc(14px + var(--safe-right)) 24px calc(14px + var(--safe-left));
  }
  .search-main {
    padding: 0 calc(12px + var(--safe-right)) 40px calc(12px + var(--safe-left));
  }
  .filter-hint {
    display: none;
  }
  .result-card {
    flex-direction: column;
    gap: 12px;
    padding: 14px;
  }
  .result-actions {
    flex-direction: row;
    flex-wrap: wrap;
    padding-top: 0;
  }
}
</style>
