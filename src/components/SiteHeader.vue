<template>
  <header class="site-header">
    <div class="header-inner">
      <RouterLink class="brand" :to="{ name: 'landing' }" aria-label="星布谷地曲谱馆首页">
        <span class="brand-mark" aria-hidden="true">♪</span>
        <span class="brand-text">星布谷地<small>曲谱馆</small></span>
      </RouterLink>

      <div ref="searchRoot" class="global-search">
        <div class="gsearch-box">
          <svg class="gsearch-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5 21 21" />
          </svg>
          <input
            ref="inputEl"
            v-model="query"
            class="gsearch-input"
            type="search"
            placeholder="搜索全部曲谱：曲名 / 拼音 / 首字母 / 歌手 / 标签…"
            autocomplete="off"
            enterkeyhint="search"
            role="combobox"
            aria-label="全局搜索曲谱"
            :aria-expanded="panelVisible"
            aria-controls="global-search-panel"
            aria-autocomplete="list"
            :aria-activedescendant="activeId"
            @focus="onFocus"
            @input="onInput"
            @keydown="onKeydown"
            @focusout="onFocusOut"
          />
          <kbd v-if="!query" class="gsearch-kbd" aria-hidden="true">/</kbd>
          <button
            v-else
            class="gsearch-clear"
            type="button"
            aria-label="清空搜索内容"
            @mousedown.prevent
            @click="clearQuery"
          >
            ✕
          </button>
        </div>

        <div
          v-if="panelVisible"
          id="global-search-panel"
          class="gsearch-panel"
          role="listbox"
          aria-label="搜索建议"
          @mousedown.prevent
        >
          <template v-if="suggestionItems.length">
            <button
              v-for="(item, index) in suggestionItems"
              :id="`gsearch-opt-${index}`"
              :key="item.song.id"
              class="gsearch-item"
              :class="{ active: index === activeIndex }"
              type="button"
              role="option"
              :aria-selected="index === activeIndex"
              @mouseenter="activeIndex = index"
              @click="goSong(item.song)"
            >
              <span class="item-main">
                <span class="item-title">
                  <HighlightText :text="item.song.title" :tokens="tokens" :title-chars="item.titleChars" />
                  <span v-if="item.song.credit" class="item-credit">
                    <HighlightText :text="item.song.credit" :tokens="tokens" />
                  </span>
                </span>
                <span class="item-sub">
                  <template v-if="item.song.subtitle">
                    <HighlightText :text="item.song.subtitle" :tokens="tokens" />
                  </template>
                  <template v-else>{{ folderTitle(item.song.folder) }} · {{ item.song.bars }} 小节</template>
                </span>
              </span>
              <span class="item-side">
                <span class="inst-pill" :class="item.song.instrument">
                  {{ item.song.instrument === 'guitar' ? '吉他' : '竖笛' }}
                </span>
                <span class="item-meta">
                  {{ DIFF_LABEL[item.song.difficulty] || '进阶' }} · {{ item.song.bpm }} BPM
                </span>
              </span>
            </button>
          </template>
          <div v-else class="gsearch-empty">
            没有找到匹配「{{ query.trim() }}」的曲谱，换个关键词或试试拼音首字母。
          </div>
          <div class="gsearch-foot">
            <button v-if="results.length" class="gsearch-all" type="button" @click="submitSearch">
              <span>查看全部 {{ results.length }} 条结果</span>
              <span aria-hidden="true">→</span>
            </button>
            <div v-else class="gsearch-tip">按 Enter 打开搜索结果页</div>
          </div>
        </div>
      </div>

      <nav class="header-nav" aria-label="主导航">
        <RouterLink class="nav-link" :to="{ name: 'instrument', params: { inst: 'recorder' } }">竖笛</RouterLink>
        <RouterLink class="nav-link" :to="{ name: 'instrument', params: { inst: 'guitar' } }">吉他</RouterLink>
        <RouterLink class="nav-link me-link" :to="{ name: 'me' }">♡ 我的谱本</RouterLink>
        <a
          class="gh-link"
          :href="REPO_URL"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub 项目仓库"
          title="GitHub 项目仓库"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path
              fill="currentColor"
              d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"
            />
          </svg>
        </a>
      </nav>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import type { Song } from '../types/song'
import { DIFF_LABEL, REPO_URL } from '../lib/constants'
import { searchSongs, titlePinyin, tokenize } from '../lib/search'
import { folderTitle, SONGS } from '../composables/useLibrary'
import { practiceOpen } from '../composables/usePractice'
import HighlightText from './HighlightText.vue'

const SUGGESTION_LIMIT = 8

const route = useRoute()
const router = useRouter()
const searchRoot = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)

const initialQ = route.name === 'search' && typeof route.query.q === 'string' ? route.query.q : ''
const query = ref(initialQ)
const panelOpen = ref(false)
const activeIndex = ref(-1)

const tokens = computed(() => tokenize(query.value))
const results = computed(() => searchSongs(SONGS, query.value))
const suggestions = computed(() => results.value.slice(0, SUGGESTION_LIMIT))
const suggestionItems = computed(() =>
  suggestions.value.map((song) => ({ song, titleChars: titlePinyin(song.id) })),
)
const panelVisible = computed(() => panelOpen.value && tokens.value.length > 0)
const activeId = computed(() => (activeIndex.value >= 0 ? `gsearch-opt-${activeIndex.value}` : undefined))

function songLink(song: Song): RouteLocationRaw {
  const [top, sub] = song.folder.split('/')
  return {
    name: 'category',
    params: { inst: song.instrument, top: top ?? '', sub: sub ?? '' },
    query: { song: song.id },
  }
}

function onInput(): void {
  panelOpen.value = true
  activeIndex.value = -1
}

function onFocus(): void {
  if (tokens.value.length) panelOpen.value = true
}

function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null
  if (!next || !searchRoot.value?.contains(next)) {
    panelOpen.value = false
    activeIndex.value = -1
  }
}

function scrollActiveIntoView(): void {
  void nextTick(() => {
    const id = `gsearch-opt-${activeIndex.value}`
    document.getElementById(id)?.scrollIntoView({ block: 'nearest' })
  })
}

function goSong(song: Song): void {
  panelOpen.value = false
  activeIndex.value = -1
  inputEl.value?.blur()
  void router.push(songLink(song))
}

function submitSearch(): void {
  const q = query.value.trim()
  if (!q) return
  panelOpen.value = false
  activeIndex.value = -1
  inputEl.value?.blur()
  if (route.name === 'search' && route.query.q === q) return
  void router.push({ name: 'search', query: { q } })
}

function clearQuery(): void {
  query.value = ''
  panelOpen.value = false
  activeIndex.value = -1
  inputEl.value?.focus()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.isComposing) return
  const count = suggestions.value.length
  if (event.key === 'ArrowDown') {
    if (!count) return
    event.preventDefault()
    panelOpen.value = true
    activeIndex.value = activeIndex.value < count - 1 ? activeIndex.value + 1 : 0
    scrollActiveIntoView()
  } else if (event.key === 'ArrowUp') {
    if (!count) return
    event.preventDefault()
    panelOpen.value = true
    activeIndex.value = activeIndex.value <= 0 ? count - 1 : activeIndex.value - 1
    scrollActiveIntoView()
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const picked = panelVisible.value ? suggestions.value[activeIndex.value] : undefined
    if (picked) goSong(picked)
    else submitSearch()
  } else if (event.key === 'Escape') {
    if (panelOpen.value) {
      event.preventDefault()
      event.stopPropagation()
      panelOpen.value = false
      activeIndex.value = -1
    }
  } else if (event.key === 'Tab') {
    panelOpen.value = false
    activeIndex.value = -1
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return (
    !!el &&
    (el.tagName === 'INPUT' ||
      el.tagName === 'TEXTAREA' ||
      el.tagName === 'SELECT' ||
      el.isContentEditable)
  )
}

function focusSearch(): void {
  const el = inputEl.value
  if (!el) return
  el.focus()
  el.select()
  if (query.value.trim()) panelOpen.value = true
}

function onGlobalKeydown(event: KeyboardEvent): void {
  if (practiceOpen.value) return
  const mod = event.metaKey || event.ctrlKey
  if (mod && !event.altKey && (event.key === 'k' || event.key === 'K')) {
    event.preventDefault()
    focusSearch()
    return
  }
  if (event.key === '/' && !mod && !event.altKey && !(event.target as HTMLElement | null)?.isContentEditable && !isTypingTarget(event.target)) {
    event.preventDefault()
    focusSearch()
  }
}

function onDocPointerDown(event: PointerEvent): void {
  if (!searchRoot.value?.contains(event.target as Node)) {
    panelOpen.value = false
    activeIndex.value = -1
  }
}

watch(query, () => {
  activeIndex.value = -1
})

watch(
  () => route.fullPath,
  () => {
    panelOpen.value = false
    activeIndex.value = -1
    if (route.name === 'search') {
      query.value = typeof route.query.q === 'string' ? route.query.q : ''
    } else {
      query.value = ''
    }
  },
)

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
  document.addEventListener('pointerdown', onDocPointerDown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  document.removeEventListener('pointerdown', onDocPointerDown)
})
</script>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 80;
  padding-top: var(--safe-top);
  background: rgba(255, 248, 234, 0.94);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border-bottom: 1.5px solid #f1e3cd;
}
.header-inner {
  max-width: 1120px;
  margin: 0 auto;
  padding: 9px 20px;
  display: flex;
  align-items: center;
  gap: 14px;
}
.brand {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  text-decoration: none;
  color: #3a7f63;
}
.brand-mark {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #2f8f72;
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: 'Baloo 2', var(--font-body);
  font-size: 18px;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 2px 0 #216b55;
}
.brand-text {
  font-family: var(--font-cute);
  font-size: 21px;
  letter-spacing: 1px;
  line-height: 1;
  white-space: nowrap;
}
.brand-text small {
  margin-left: 4px;
  font-family: var(--font-body);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
  color: #e07a5f;
}
.global-search {
  position: relative;
  flex: 1 1 280px;
  min-width: 0;
  max-width: 620px;
  margin-right: auto;
}
.gsearch-box {
  position: relative;
  display: flex;
  align-items: center;
}
.gsearch-icon {
  position: absolute;
  left: 12px;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: #8a7b68;
  stroke-width: 2.2;
  stroke-linecap: round;
  pointer-events: none;
}
.gsearch-input {
  width: 100%;
  padding: 8px 58px 8px 35px;
  border: 2px solid #e8d7bd;
  border-radius: 999px;
  background: #fffdf7;
  color: var(--ink);
  font-size: 14px;
  line-height: 1.4;
  outline: none;
  appearance: none;
  -webkit-appearance: none;
  box-shadow: 0 2px 0 rgba(196, 164, 118, 0.16);
  transition: border-color 0.15s, box-shadow 0.15s;
}
.gsearch-input::placeholder {
  color: #9c8e7a;
}
.gsearch-input::-webkit-search-cancel-button {
  display: none;
}
.gsearch-input:focus {
  border-color: #2f8f72;
  box-shadow: 0 0 0 3px rgba(47, 143, 114, 0.16);
}
.gsearch-kbd {
  position: absolute;
  right: 10px;
  padding: 1px 7px;
  border: 1px solid #e3d4bc;
  border-radius: 6px;
  background: #fbf4e6;
  color: #8a7b68;
  font-family: ui-monospace, Menlo, monospace;
  font-size: 11px;
  line-height: 1.5;
  pointer-events: none;
}
.gsearch-clear {
  position: absolute;
  right: 7px;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 50%;
  background: #f1e3cd;
  color: #6f6252;
  font-size: 12px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.gsearch-clear:hover {
  background: #e6d3b5;
}
.gsearch-panel {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  z-index: 90;
  max-height: min(72vh, 480px);
  overflow-y: auto;
  padding: 6px;
  background: #fffdf7;
  border: 2px solid #f1e3cd;
  border-radius: 18px;
  box-shadow: 0 8px 0 rgba(206, 176, 132, 0.16), 0 18px 34px rgba(90, 70, 40, 0.18);
}
.gsearch-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: var(--ink);
  text-align: left;
  cursor: pointer;
}
.gsearch-item.active,
.gsearch-item:hover {
  background: #eaf5ef;
}
.item-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: 1;
}
.item-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  font-family: var(--font-cute);
  font-size: 16px;
  line-height: 1.35;
  color: #3f352d;
}
.item-credit {
  font-family: var(--font-body);
  font-size: 11.5px;
  font-weight: 600;
  color: #7a6c59;
}
.item-sub {
  font-size: 12px;
  color: #7a6c59;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.item-side {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.inst-pill {
  padding: 1px 8px;
  border-radius: 999px;
  background: #e3f5eb;
  color: #246e58;
  font-size: 10.5px;
  font-weight: 700;
  white-space: nowrap;
}
.inst-pill.guitar {
  background: #ffeadf;
  color: #b6583d;
}
.item-meta {
  font-size: 10.5px;
  color: #8a7b68;
  white-space: nowrap;
}
.gsearch-empty {
  padding: 16px 12px;
  text-align: center;
  font-size: 13px;
  color: #7a6c59;
}
.gsearch-foot {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px dashed #eadbc3;
}
.gsearch-all {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: #246e58;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.gsearch-all:hover {
  background: #eaf5ef;
}
.gsearch-tip {
  padding: 6px 10px;
  font-size: 11.5px;
  color: #8a7b68;
  text-align: center;
}
.header-nav {
  flex: none;
  display: flex;
  align-items: center;
  gap: 4px;
}
.nav-link {
  padding: 5px 10px;
  border: 1.5px solid transparent;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 700;
  color: #5f5346;
  text-decoration: none;
  white-space: nowrap;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.nav-link:hover {
  background: #fffdf7;
  border-color: #f1e3cd;
  color: #246e58;
}
.nav-link.router-link-active {
  background: #e3f5eb;
  color: #246e58;
}
.gh-link {
  width: 32px;
  height: 32px;
  margin-left: 4px;
  border: 1.5px solid #e3d4bc;
  border-radius: 50%;
  background: #fffdf7;
  color: #4b4037;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  box-shadow: 0 2px 0 rgba(196, 164, 118, 0.18);
  transition: color 0.15s, border-color 0.15s, transform 0.15s;
}
.gh-link svg {
  width: 18px;
  height: 18px;
}
.gh-link:hover {
  color: #2f8f72;
  border-color: #2f8f72;
  transform: translateY(-1px);
}
.gh-link:active {
  transform: translateY(1px);
  box-shadow: none;
}
@media (max-width: 760px) {
  .header-inner {
    padding: 8px 12px;
    gap: 8px;
    flex-wrap: wrap;
  }
  .brand-mark {
    width: 28px;
    height: 28px;
    font-size: 16px;
  }
  .brand-text {
    font-size: 18px;
  }
  .brand-text small {
    display: none;
  }
  .header-nav {
    margin-left: auto;
    gap: 2px;
  }
  .nav-link {
    padding: 4px 6px;
    font-size: 12px;
  }
  .gh-link {
    width: 28px;
    height: 28px;
    margin-left: 2px;
  }
  .gh-link svg {
    width: 16px;
    height: 16px;
  }
  .global-search {
    order: 3;
    flex: 1 1 100%;
    max-width: none;
  }
  .gsearch-input {
    padding: 7px 34px 7px 33px;
    font-size: 16px; /* 避免 iOS 聚焦输入框时自动放大页面 */
  }
  .gsearch-kbd {
    display: none;
  }
  .item-meta {
    display: none;
  }
  .gsearch-panel {
    max-height: min(60vh, 420px);
  }
}
</style>
