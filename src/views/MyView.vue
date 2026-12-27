<template>
  <div class="my-page">
    <header class="hero">
      <span class="hero-blob hb1" aria-hidden="true" />
      <span class="hero-blob hb2" aria-hidden="true" />
      <svg class="hero-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c1.1 7.2 4.8 10.9 12 12-7.2 1.1-10.9 4.8-12 12-1.1-7.2-4.8-10.9-12-12 7.2-1.1 10.9-4.8 12-12z" /></svg>
      <div class="hero-inner">
        <RouterLink class="backlink" :to="{ name: 'landing' }">← 返回曲谱馆首页</RouterLink>
        <div class="hero-kicker">MY SCOREBOOK · 我的</div>
        <h1>我的谱本</h1>
        <p class="hero-sub">收藏、已学会和练习记录都保存在这台设备上，换设备不会同步。</p>
        <div class="hero-stats">
          <div class="hero-stat"><b>{{ favoriteSongs.length }}</b><span>收藏</span></div>
          <div class="hero-stat"><b>{{ learnedSongs.length }}</b><span>已学会</span></div>
          <div class="hero-stat"><b>{{ profile.records.length }}</b><span>练习次数</span></div>
          <div class="hero-stat"><b>{{ today.count }}</b><span>今日练习</span></div>
        </div>
      </div>
    </header>

    <main>
      <div class="tabs" role="tablist" aria-label="我的曲谱分类">
        <button
          v-for="item in tabs"
          :key="item.id"
          class="tab-btn"
          :class="{ active: tab === item.id }"
          type="button"
          role="tab"
          :aria-selected="tab === item.id"
          @click="tab = item.id"
        >
          {{ item.label }}<em>{{ item.count }}</em>
        </button>
      </div>

      <section v-if="tab === 'favorites'" class="panel" role="tabpanel" aria-label="收藏">
        <div v-if="favoriteSongs.length" class="song-list">
          <article v-for="song in favoriteSongs" :key="song.id" class="song-row">
            <div class="row-main">
              <div class="row-title">{{ song.title }}<span v-if="song.credit" class="row-credit">{{ song.credit }}</span></div>
              <div v-if="song.subtitle" class="row-sub">{{ song.subtitle }}</div>
              <div class="row-meta">
                <span class="mini-pill">{{ song.instrument === 'guitar' ? '吉他' : '竖笛' }}</span>
                <span class="mini-pill bpm">{{ song.bpm }} BPM</span>
                <span v-if="song.key" class="mini-pill key">Key: {{ song.key }}</span>
                <span class="mini-pill">{{ DIFF_LABEL[song.difficulty] || '进阶' }} · {{ song.bars }} 小节</span>
              </div>
            </div>
            <div class="row-actions">
              <button class="act primary" type="button" @click="openTrainer(song)">节奏练习</button>
              <RouterLink class="act" :to="{ name: 'category', params: splitFolder(song), query: { q: song.title } }">打开谱面</RouterLink>
              <button class="act icon on" type="button" title="取消收藏" aria-label="取消收藏" @click="toggleFavorite(song.id)">♥</button>
            </div>
          </article>
        </div>
        <div v-else class="empty">
          <p>还没有收藏的曲子。在曲谱卡片上点「♡ 收藏」，喜欢的谱子就会出现在这里。</p>
          <RouterLink class="empty-btn" :to="{ name: 'all', params: { inst: 'recorder' } }">去竖笛馆逛逛 →</RouterLink>
        </div>
      </section>

      <section v-else-if="tab === 'learned'" class="panel" role="tabpanel" aria-label="已学会">
        <div v-if="learnedSongs.length" class="song-list">
          <article v-for="song in learnedSongs" :key="song.id" class="song-row">
            <div class="row-main">
              <div class="row-title">{{ song.title }}<span v-if="song.credit" class="row-credit">{{ song.credit }}</span></div>
              <div v-if="song.subtitle" class="row-sub">{{ song.subtitle }}</div>
              <div class="row-meta">
                <span class="mini-pill">{{ song.instrument === 'guitar' ? '吉他' : '竖笛' }}</span>
                <span class="mini-pill bpm">{{ song.bpm }} BPM</span>
                <span v-if="song.key" class="mini-pill key">Key: {{ song.key }}</span>
                <span class="mini-pill">{{ DIFF_LABEL[song.difficulty] || '进阶' }} · {{ song.bars }} 小节</span>
              </div>
            </div>
            <div class="row-actions">
              <button class="act primary" type="button" @click="openTrainer(song)">节奏练习</button>
              <RouterLink class="act" :to="{ name: 'category', params: splitFolder(song), query: { q: song.title } }">打开谱面</RouterLink>
              <button class="act icon done" type="button" title="取消已学会标记" aria-label="取消已学会标记" @click="toggleLearned(song.id)">✓</button>
            </div>
          </article>
        </div>
        <div v-else class="empty">
          <p>还没有标记已学会的曲子。练熟后在曲谱卡片或练习结果里点「标记已学会」。</p>
          <RouterLink class="empty-btn" :to="{ name: 'all', params: { inst: 'recorder' } }">去挑一首练练 →</RouterLink>
        </div>
      </section>

      <section v-else-if="tab === 'recent'" class="panel" role="tabpanel" aria-label="最近练习">
        <div v-if="recentItems.length" class="song-list">
          <article v-for="item in recentItems" :key="item.song.id" class="song-row">
            <div class="row-main">
              <div class="row-title">{{ item.song.title }}<span v-if="item.song.credit" class="row-credit">{{ item.song.credit }}</span></div>
              <div class="recent-stats">
                <span class="time-text">{{ formatRecordTime(item.record.at) }}</span>
                <span class="mini-pill">{{ MODE_LABEL[item.record.mode] }}</span>
                <span class="mini-pill">{{ item.record.speed }}x</span>
                <span v-if="item.record.loop" class="mini-pill loop">AB 循环</span>
                <span class="stat-text">{{ statText(item.record) }}</span>
              </div>
            </div>
            <div class="row-actions">
              <button class="act primary" type="button" @click="openTrainer(item.song)">继续练习</button>
              <RouterLink class="act" :to="{ name: 'category', params: splitFolder(item.song), query: { q: item.song.title } }">打开谱面</RouterLink>
            </div>
          </article>
        </div>
        <div v-else class="empty">
          <p>还没有练习记录。打开任意曲谱里的「节奏练习」，练完就会自动保存在这里。</p>
          <RouterLink class="empty-btn" :to="{ name: 'all', params: { inst: 'recorder' } }">去曲谱馆 →</RouterLink>
        </div>
      </section>

      <section v-else class="panel" role="tabpanel" aria-label="历史成绩">
        <div v-if="historyItems.length" class="history-list">
          <article v-for="(item, index) in historyItems" :key="item.record.at + '-' + index" class="history-row">
            <div class="hist-time">{{ formatRecordTime(item.record.at) }}</div>
            <div class="hist-main">
              <div class="hist-title">
                {{ item.song.title }}
                <span class="mini-pill">{{ item.song.instrument === 'guitar' ? '吉他' : '竖笛' }}</span>
                <span class="mini-pill">{{ MODE_LABEL[item.record.mode] }}</span>
                <span class="mini-pill">{{ item.record.speed }}x</span>
                <span v-if="item.record.loop" class="mini-pill loop">AB 循环</span>
              </div>
              <div class="hist-stats">{{ statText(item.record) }}</div>
            </div>
            <button class="act primary small" type="button" @click="openTrainer(item.song)">再练</button>
          </article>
        </div>
        <div v-else class="empty">
          <p>历史成绩还是空的。完成一次节奏练习后，这里会记录得分、连击、准确率和练习时间。</p>
          <RouterLink class="empty-btn" :to="{ name: 'all', params: { inst: 'recorder' } }">开始第一次练习 →</RouterLink>
        </div>
      </section>

      <SiteFooter />
    </main>

    <RhythmTrainer
      v-if="trainerSong"
      :songs="trainerSongs"
      :initial-song="trainerSong"
      @close="trainerSong = null"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import type { Song } from '../types/song'
import { DIFF_LABEL } from '../lib/constants'
import {
  MODE_LABEL,
  formatRecordTime,
  recentUniqueRecords,
  summarizeToday,
  type PracticeRecord,
} from '../lib/practice'
import { songById, songsByInstrument } from '../composables/useLibrary'
import { profile, toggleFavorite, toggleLearned } from '../composables/useProfile'
import RhythmTrainer from '../components/RhythmTrainer.vue'
import SiteFooter from '../components/SiteFooter.vue'

type Tab = 'favorites' | 'learned' | 'recent' | 'history'
const tab = ref<Tab>('favorites')
const trainerSong = ref<Song | null>(null)

const favoriteSongs = computed(() =>
  profile.value.favorites.map((id) => songById(id)).filter((song): song is Song => !!song),
)
const learnedSongs = computed(() =>
  profile.value.learned.map((id) => songById(id)).filter((song): song is Song => !!song),
)
const today = computed(() => summarizeToday(profile.value.records))

interface RecordWithSong {
  record: PracticeRecord
  song: Song
}

function withSong(records: PracticeRecord[]): RecordWithSong[] {
  const out: RecordWithSong[] = []
  for (const record of records) {
    const song = songById(record.songId)
    if (song) out.push({ record, song })
  }
  return out
}

const recentItems = computed(() => withSong(recentUniqueRecords(profile.value.records, 12)))
const historyItems = computed(() => withSong(profile.value.records))

const tabs = computed<{ id: Tab; label: string; count: number }[]>(() => [
  { id: 'favorites', label: '收藏', count: favoriteSongs.value.length },
  { id: 'learned', label: '已学会', count: learnedSongs.value.length },
  { id: 'recent', label: '最近练习', count: recentItems.value.length },
  { id: 'history', label: '历史成绩', count: profile.value.records.length },
])

const trainerSongs = computed(() =>
  trainerSong.value ? songsByInstrument(trainerSong.value.instrument) : [],
)

function splitFolder(song: Song): { inst: Song['instrument']; top: string; sub: string } {
  const [top, sub] = song.folder.split('/')
  return { inst: song.instrument, top: top ?? '', sub: sub ?? '' }
}

function openTrainer(song: Song): void {
  trainerSong.value = song
}

function statText(record: PracticeRecord): string {
  if (record.accuracy !== null) {
    return `得分 ${record.score} · 最高连击 ${record.maxCombo} · 准确率 ${record.accuracy}%`
  }
  return `只提示模式 · 按对 ${record.perfect + record.good} 个音`
}
</script>

<style scoped>
.my-page {
  min-height: 100vh;
  min-height: 100dvh;
  background: #fff8ea;
  color: #4b4037;
}
.hero {
  position: relative;
  overflow: hidden;
  padding: calc(26px + var(--safe-top)) calc(20px + var(--safe-right)) 38px calc(20px + var(--safe-left));
  background: linear-gradient(180deg, #d8f3e6 0%, #fff8ea 100%);
}
.hero-blob {
  position: absolute;
  border-radius: 50%;
  background: #fff1cf;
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
  max-width: 980px;
  margin: 0 auto;
  position: relative;
  z-index: 1;
}
.backlink {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #2f8f72;
  text-decoration: none;
  font-size: 13px;
  font-weight: 700;
  background: #fffdf7;
  border: 2px solid #f1e3cd;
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
  color: #2f8f72;
  opacity: 0.75;
}
.hero h1 {
  margin: 4px 0 6px;
  font-family: var(--font-cute);
  font-weight: 400;
  font-size: clamp(32px, 4.6vw, 48px);
  letter-spacing: 2px;
  line-height: 1.2;
  text-shadow: 0 2px 0 #fffdf7;
}
.hero-sub {
  margin: 0;
  font-size: 13.5px;
  color: #7a6c59;
}
.hero-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
}
.hero-stat {
  min-width: 92px;
  background: #fffdf7;
  border: 2px solid #f1e3cd;
  border-radius: 18px;
  padding: 8px 16px 7px;
  box-shadow: 0 3px 0 rgba(206, 176, 132, 0.18);
  display: flex;
  flex-direction: column;
  align-items: center;
}
.hero-stat b {
  font-family: 'Baloo 2', var(--font-body);
  font-size: 23px;
  line-height: 1.15;
  color: #2f8f72;
}
.hero-stat span {
  font-size: 11.5px;
  font-weight: 600;
  color: #7a6c59;
}
main {
  max-width: 980px;
  margin: 0 auto;
  padding: 4px calc(20px + var(--safe-right)) calc(60px + var(--safe-bottom)) calc(20px + var(--safe-left));
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}
.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 999px;
  border: 2px solid #f1e3cd;
  background: #fffdf7;
  color: #4b4037;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  touch-action: manipulation;
  box-shadow: 0 3px 0 rgba(196, 164, 118, 0.16);
  transition: transform 0.15s, border-color 0.15s, background 0.15s;
}
.tab-btn em {
  font-style: normal;
  font-family: 'Baloo 2', var(--font-body);
  font-size: 11px;
  font-weight: 700;
  padding: 0 7px;
  border-radius: 999px;
  background: #f7efe2;
  color: #776957;
}
.tab-btn:hover {
  border-color: #2f8f72;
  transform: translateY(-1px);
}
.tab-btn.active {
  background: #2f8f72;
  border-color: #2f8f72;
  color: #fff;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.16);
}
.tab-btn.active em {
  background: rgba(255, 255, 255, 0.22);
  color: #fff;
}
.panel {
  min-height: 220px;
}
.song-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.song-row {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  background: #fffdf7;
  border: 2px solid #f3e6d2;
  border-radius: 20px;
  padding: 16px 18px;
  box-shadow: 0 5px 0 rgba(206, 176, 132, 0.18), 0 10px 20px rgba(120, 96, 60, 0.05);
}
.row-main {
  flex: 1;
  min-width: 200px;
}
.row-title {
  font-family: var(--font-cute);
  font-size: 21px;
  line-height: 1.3;
  letter-spacing: 0.5px;
  color: #4b4037;
}
.row-credit {
  display: inline-block;
  margin-left: 8px;
  padding: 1px 9px 2px;
  border-radius: 999px;
  background: #f7efe2;
  color: #6f6252;
  font-family: var(--font-body);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0;
  vertical-align: middle;
  white-space: nowrap;
}
.row-sub {
  font-size: 12px;
  color: #7a6c59;
  margin-top: 2px;
}
.row-meta,
.recent-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: center;
  margin-top: 6px;
  font-size: 11.5px;
  color: #776957;
}
.mini-pill {
  display: inline-block;
  padding: 2px 9px;
  border-radius: 999px;
  background: #f7efe2;
  color: #6f6252;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.mini-pill.bpm {
  background: #fff2c9;
  color: #a47616;
}
.mini-pill.loop {
  background: #fdeedd;
  color: #a76625;
}
.time-text {
  font-size: 12px;
  color: #8a7b67;
  margin-right: 2px;
}
.stat-text {
  margin-left: 4px;
  font-weight: 600;
  color: #5f5345;
}
.row-actions {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.act {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 7px 14px;
  border-radius: 999px;
  border: 2px solid #f1e3cd;
  background: #fffdf7;
  color: #4b4037;
  font-size: 12.5px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
  touch-action: manipulation;
  transition: transform 0.15s, border-color 0.15s, background 0.15s;
}
.act:hover {
  border-color: #2f8f72;
  transform: translateY(-1px);
}
.act.primary {
  background: #2f8f72;
  border-color: #2f8f72;
  color: #fff;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.14);
}
.act.primary:hover {
  filter: brightness(1.06);
}
.act.small {
  padding: 6px 13px;
  font-size: 12px;
}
.act.icon {
  width: 36px;
  padding: 0;
  height: 34px;
  font-size: 16px;
  line-height: 1;
}
.act.icon.on {
  background: #ffe9e4;
  border-color: #f3b3a6;
  color: #c4573f;
}
.act.icon.done {
  background: #e3f5eb;
  border-color: #b8ddcb;
  color: #246e58;
}
.history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.history-row {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #fffdf7;
  border: 2px solid #f3e6d2;
  border-radius: 16px;
  padding: 11px 14px;
}
.hist-time {
  flex: none;
  width: 118px;
  font-size: 12px;
  color: #8a7b67;
  font-variant-numeric: tabular-nums;
}
.hist-main {
  flex: 1;
  min-width: 0;
}
.hist-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  font-family: var(--font-cute);
  font-size: 18px;
  line-height: 1.35;
  color: #4b4037;
}
.hist-stats {
  margin-top: 2px;
  font-size: 12px;
  color: #6f6252;
  font-weight: 600;
}
.empty {
  text-align: center;
  padding: 44px 18px;
  background: #fffdf7;
  border: 2px dashed #e8d7bd;
  border-radius: 24px;
  color: #7a6c59;
}
.empty p {
  margin: 0 auto 16px;
  max-width: 460px;
  font-size: 13.5px;
  line-height: 1.8;
}
.empty-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 20px;
  border-radius: 999px;
  background: #2f8f72;
  color: #fff;
  text-decoration: none;
  font-size: 13.5px;
  font-weight: 700;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.14);
  transition: transform 0.15s;
}
.empty-btn:hover {
  transform: translateY(-2px);
}
@media (max-width: 640px) {
  .hero {
    padding: calc(20px + var(--safe-top)) calc(14px + var(--safe-right)) 30px calc(14px + var(--safe-left));
  }
  main {
    padding: 2px calc(12px + var(--safe-right)) calc(46px + var(--safe-bottom)) calc(12px + var(--safe-left));
  }
  .song-row {
    padding: 14px 13px;
    border-radius: 18px;
  }
  .row-title {
    font-size: 19px;
  }
  .row-actions {
    width: 100%;
  }
  .row-actions .act {
    flex: 1;
  }
  .row-actions .act.icon {
    flex: none;
  }
  .history-row {
    flex-wrap: wrap;
    gap: 6px 10px;
    padding: 10px 12px;
  }
  .hist-time {
    width: auto;
    font-size: 11px;
  }
  .hist-main {
    flex-basis: calc(100% - 130px);
  }
  .hist-btn,
  .history-row .act {
    margin-left: auto;
  }
  .tab-btn {
    padding: 7px 12px;
    font-size: 12.5px;
  }
  .hero-stat {
    min-width: 78px;
    padding: 6px 12px 5px;
  }
  .hero-stat b {
    font-size: 20px;
  }
}
.mini-pill.key {
  background: #e8efff;
  color: #3a579c;
}
</style>
