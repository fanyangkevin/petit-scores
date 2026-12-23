<template>
  <div class="landing-page">
    <div class="bg-deco" aria-hidden="true">
      <svg class="doodle cloud c1" viewBox="0 0 120 60">
        <path d="M18 46c-10 0-16-6-16-14 0-9 7-15 16-14 3-11 13-18 24-16 7-10 22-10 29 0 11-2 21 5 23 16 10 1 17 7 17 15 0 8-7 13-17 13H18z" />
      </svg>
      <svg class="doodle cloud c2" viewBox="0 0 120 60">
        <path d="M18 46c-10 0-16-6-16-14 0-9 7-15 16-14 3-11 13-18 24-16 7-10 22-10 29 0 11-2 21 5 23 16 10 1 17 7 17 15 0 8-7 13-17 13H18z" />
      </svg>
      <svg class="doodle star s1" viewBox="0 0 24 24"><path d="M12 0c1.1 7.2 4.8 10.9 12 12-7.2 1.1-10.9 4.8-12 12-1.1-7.2-4.8-10.9-12-12 7.2-1.1 10.9-4.8 12-12z" /></svg>
      <svg class="doodle star s2" viewBox="0 0 24 24"><path d="M12 0c1.1 7.2 4.8 10.9 12 12-7.2 1.1-10.9 4.8-12 12-1.1-7.2-4.8-10.9-12-12 7.2-1.1 10.9-4.8 12-12z" /></svg>
      <svg class="doodle star s3" viewBox="0 0 24 24"><path d="M12 0c1.1 7.2 4.8 10.9 12 12-7.2 1.1-10.9 4.8-12 12-1.1-7.2-4.8-10.9-12-12 7.2-1.1 10.9-4.8 12-12z" /></svg>
      <svg class="doodle note n1" viewBox="0 0 24 30"><ellipse cx="7" cy="22" rx="6" ry="4.5" /><rect x="11" y="4" width="2.6" height="18" rx="1.3" /><path d="M13 4c4 .4 7 1.8 8 4.4-2-1.2-4.4-1.8-8-1.8V4z" /></svg>
      <svg class="doodle note n2" viewBox="0 0 24 30"><ellipse cx="7" cy="22" rx="6" ry="4.5" /><rect x="11" y="4" width="2.6" height="18" rx="1.3" /><path d="M13 4c4 .4 7 1.8 8 4.4-2-1.2-4.4-1.8-8-1.8V4z" /></svg>
      <div class="ground g1" />
      <div class="ground g2" />
      <div class="ground g3" />
    </div>

    <div class="wrap">
      <div class="head">
        <div class="tagline">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c1.1 7.2 4.8 10.9 12 12-7.2 1.1-10.9 4.8-12 12-1.1-7.2-4.8-10.9-12-12 7.2-1.1 10.9-4.8 12-12z" /></svg>
          <span>Petit Planet · 曲谱小屋</span>
        </div>
        <h1>星布谷地<small>曲谱馆</small></h1>
        <p class="sub">吹吹竖笛，拨拨吉他，挑首喜欢的曲子 · 共 {{ total }} 首</p>
      </div>

      <div class="portals">
        <RouterLink class="portal recorder" :to="{ name: 'instrument', params: { inst: 'recorder' } }">
          <div class="portal-body">
            <div class="portal-top">
              <div class="portal-icon" v-html="recorder.icon" />
              <div>
                <div class="portal-en">RECORDER</div>
                <div class="portal-name">竖笛馆</div>
              </div>
            </div>
            <div class="portal-desc">
              七音单八度竖笛 · 字母键位 <b>A S D F J K L</b><br />
              原神 · 热梗 · 二次元 · 游戏BGM · 华语歌
            </div>
            <div class="portal-count">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c1.1 7.2 4.8 10.9 12 12-7.2 1.1-10.9 4.8-12 12-1.1-7.2-4.8-10.9-12-12 7.2-1.1 10.9-4.8 12-12z" /></svg>
              {{ recorderCount }} 首竖笛曲谱
            </div>
          </div>
          <div class="portal-cta">进去看看 <span>→</span></div>
        </RouterLink>

        <RouterLink class="portal guitar" :to="{ name: 'instrument', params: { inst: 'guitar' } }">
          <div class="portal-body">
            <div class="portal-top">
              <div class="portal-icon" v-html="guitar.icon" />
              <div>
                <div class="portal-en">GUITAR</div>
                <div class="portal-name">吉他馆</div>
              </div>
            </div>
            <div class="portal-desc">
              七和弦伴奏谱 · 按键即和弦<br />
              <b>A=C · S=Dm · D=Em · F=F · J=G · K=Am · L=G7</b><br />
              扫弦伴奏与合奏伴奏
            </div>
            <div class="portal-count">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c1.1 7.2 4.8 10.9 12 12-7.2 1.1-10.9 4.8-12 12-1.1-7.2-4.8-10.9-12-12 7.2-1.1 10.9-4.8 12-12z" /></svg>
              {{ guitarCount }} 首吉他曲谱
            </div>
          </div>
          <div class="portal-cta">进去看看 <span>→</span></div>
        </RouterLink>
      </div>

      <section class="my-board" aria-label="我的练习">
        <div class="board-card today">
          <div class="board-kicker">TODAY</div>
          <div class="board-title">今日练习</div>
          <p v-if="today.count > 0" class="board-text">
            已练 {{ today.count }} 次 · {{ today.songCount }} 首<template v-if="today.bestAccuracy !== null"> · 最佳准确率 {{ today.bestAccuracy }}%</template>
          </p>
          <p v-else class="board-text muted">今天还没练习，挑首喜欢的曲子热热身吧。</p>
          <div class="board-foot">收藏 {{ favoriteCount }} 首 · 已学会 {{ learnedCount }} 首</div>
        </div>
        <div class="board-card continue">
          <div class="board-kicker">CONTINUE</div>
          <div class="board-title">继续练习</div>
          <template v-if="lastPractice">
            <div class="continue-song">
              {{ lastPractice.song.title }}
              <span v-if="lastPractice.song.credit" class="continue-credit">{{ lastPractice.song.credit }}</span>
            </div>
            <p class="board-text muted">
              上次 {{ formatRecordTime(lastPractice.record.at) }} · {{ lastPracticeText }}
            </p>
            <RouterLink
              class="continue-btn"
              :to="{ name: 'all', params: { inst: lastPractice.song.instrument }, query: { practice: lastPractice.record.songId } }"
            >
              继续练习 →
            </RouterLink>
          </template>
          <template v-else>
            <p class="board-text muted">还没有练习记录，去挑一首开始吧。</p>
            <RouterLink class="continue-btn ghost" :to="{ name: 'instrument', params: { inst: 'recorder' } }">去竖笛馆 →</RouterLink>
          </template>
        </div>
        <RouterLink class="board-link" :to="{ name: 'me' }">♡ 打开我的谱本 · 收藏 / 已学会 / 历史成绩 →</RouterLink>
      </section>

      <SiteFooter />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { INSTRUMENT_META } from '../lib/constants'
import { countByInstrument, songById } from '../composables/useLibrary'
import { profile } from '../composables/useProfile'
import { formatRecordTime, summarizeToday, type PracticeRecord } from '../lib/practice'
import SiteFooter from '../components/SiteFooter.vue'

const recorder = INSTRUMENT_META.recorder
const guitar = INSTRUMENT_META.guitar
const recorderCount = computed(() => countByInstrument('recorder'))
const guitarCount = computed(() => countByInstrument('guitar'))
const total = computed(() => recorderCount.value + guitarCount.value)

const favoriteCount = computed(() => profile.value.favorites.length)
const learnedCount = computed(() => profile.value.learned.length)
const today = computed(() => summarizeToday(profile.value.records))

const lastPractice = computed(() => {
  for (const record of profile.value.records) {
    const song = songById(record.songId)
    if (song) return { song, record }
  }
  return null
})

function practiceSummary(record: PracticeRecord): string {
  const parts: string[] = []
  if (record.accuracy !== null) parts.push(`得分 ${record.score}`, `准确率 ${record.accuracy}%`)
  else parts.push(`按对 ${record.perfect + record.good} 个音`)
  if (record.loop) parts.push('AB 循环')
  return parts.join(' · ')
}

const lastPracticeText = computed(() =>
  lastPractice.value ? practiceSummary(lastPractice.value.record) : '',
)
</script>

<style scoped>
.landing-page {
  min-height: 100vh;
  min-height: 100dvh;
  position: relative;
  overflow: hidden;
  color: #4b4037;
  background: linear-gradient(180deg, #e7f7ef 0%, #fff8e8 44%, #ffeede 100%);
  display: flex;
  flex-direction: column;
}
.bg-deco {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.doodle {
  position: absolute;
  fill: currentColor;
}
.cloud {
  color: #ffffff;
  opacity: 0.75;
}
.cloud.c1 {
  width: 180px;
  top: 9%;
  left: 5%;
}
.cloud.c2 {
  width: 130px;
  top: 22%;
  right: 7%;
  opacity: 0.6;
}
.star {
  color: #ffcf5c;
}
.star.s1 {
  width: 26px;
  top: 16%;
  right: 22%;
  animation: float 5s ease-in-out infinite;
}
.star.s2 {
  width: 18px;
  top: 34%;
  left: 16%;
  animation: float 6s 0.6s ease-in-out infinite;
}
.star.s3 {
  width: 14px;
  top: 8%;
  left: 42%;
  animation: float 7s 1.2s ease-in-out infinite;
}
.note {
  color: #7fc7a6;
  opacity: 0.75;
}
.note.n1 {
  width: 26px;
  top: 40%;
  right: 12%;
  transform: rotate(12deg);
  animation: float 6.5s 0.3s ease-in-out infinite;
}
.note.n2 {
  color: #f0a58a;
  width: 20px;
  top: 46%;
  left: 7%;
  transform: rotate(-10deg);
  animation: float 5.5s 1.4s ease-in-out infinite;
}
.ground {
  position: absolute;
  bottom: -190px;
  border-radius: 50%;
}
.ground.g1 {
  width: 760px;
  height: 330px;
  left: -140px;
  background: #c8efe0;
  opacity: 0.8;
}
.ground.g2 {
  width: 680px;
  height: 300px;
  right: -120px;
  background: #ffe1c9;
  opacity: 0.85;
}
.ground.g3 {
  width: 1100px;
  height: 260px;
  left: 50%;
  transform: translateX(-50%);
  background: #fff4dc;
  bottom: -190px;
}
@keyframes float {
  0%, 100% { transform: translateY(0) rotate(var(--r, 0deg)); }
  50% { transform: translateY(-9px) rotate(var(--r, 0deg)); }
}
@keyframes rise {
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: none; }
}
@keyframes wiggle {
  0%, 100% { transform: rotate(-3deg); }
  50% { transform: rotate(3deg); }
}
.wrap {
  width: 100%;
  max-width: 1060px;
  margin: 0 auto;
  padding: calc(54px + var(--safe-top)) calc(24px + var(--safe-right)) calc(40px + var(--safe-bottom))
    calc(24px + var(--safe-left));
  position: relative;
  z-index: 2;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.head {
  text-align: center;
  margin-bottom: 38px;
  animation: rise 0.7s ease both;
}
.tagline {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: #fffdf7;
  border: 2px solid #c9ebd9;
  border-radius: 999px;
  padding: 6px 16px 6px 11px;
  font-family: 'Baloo 2', var(--font-body);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 1px;
  color: #3d8468;
  box-shadow: 0 3px 0 rgba(151, 207, 178, 0.45);
}
.tagline svg {
  width: 16px;
  height: 16px;
  fill: #ffcf5c;
}
h1 {
  margin: 16px 0 8px;
  font-family: var(--font-cute);
  font-weight: 400;
  font-size: clamp(38px, 6.4vw, 68px);
  line-height: 1.12;
  letter-spacing: 2px;
  color: #3a7f63;
  text-shadow: 0 3px 0 #fffdf7, 0 7px 0 rgba(120, 173, 146, 0.22);
}
h1 small {
  display: inline-block;
  margin-left: 10px;
  font-size: 0.62em;
  color: #e07a5f;
  text-shadow: 0 3px 0 #fffdf7, 0 6px 0 rgba(224, 122, 95, 0.18);
  transform: rotate(-2deg);
}
.sub {
  margin: 0;
  font-size: 14.5px;
  color: #7a6c59;
  letter-spacing: 0.5px;
}
.portals {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
  animation: rise 0.8s 0.1s ease both;
}
.portal {
  position: relative;
  overflow: hidden;
  text-decoration: none;
  border-radius: 30px;
  padding: 30px 30px 26px;
  min-height: 332px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  border: 3px solid transparent;
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.25s ease;
}
.portal.recorder {
  color: #2c5e4c;
  background:
    radial-gradient(circle at 88% 10%, rgba(255, 255, 255, 0.55) 0 44px, transparent 45px),
    linear-gradient(160deg, #e6f8ef 0%, #d3f0e1 100%);
  border-color: #b2e2ca;
  box-shadow: 0 8px 0 #a9d9c1, 0 22px 38px rgba(74, 143, 111, 0.16);
}
.portal.guitar {
  color: #8b452b;
  background:
    radial-gradient(circle at 88% 10%, rgba(255, 255, 255, 0.55) 0 44px, transparent 45px),
    linear-gradient(160deg, #fff0e3 0%, #ffe0cb 100%);
  border-color: #f7c6ab;
  box-shadow: 0 8px 0 #eeb89c, 0 22px 38px rgba(201, 119, 81, 0.16);
}
.portal:hover {
  transform: translateY(-7px) rotate(-0.8deg);
}
.portal.guitar:hover {
  transform: translateY(-7px) rotate(0.8deg);
}
.portal:active {
  transform: translateY(-2px) scale(0.99);
}
.portal-top {
  display: flex;
  align-items: center;
  gap: 16px;
}
.portal-icon {
  width: 86px;
  height: 86px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fffdf7;
  border: 3px solid currentColor;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.08);
  flex: none;
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.portal:hover .portal-icon {
  animation: wiggle 0.6s ease-in-out infinite;
}
.portal-icon :deep(svg) {
  width: 56px;
  height: 56px;
}
.portal-en {
  font-family: 'Baloo 2', var(--font-body);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 3px;
  opacity: 0.62;
}
.portal-name {
  font-family: var(--font-cute);
  font-size: clamp(30px, 3.8vw, 42px);
  line-height: 1.15;
  letter-spacing: 2px;
}
.portal-desc {
  font-size: 13.5px;
  line-height: 1.95;
  opacity: 0.88;
  margin-top: 20px;
}
.portal-desc b {
  font-family: 'Baloo 2', var(--font-body);
  font-weight: 700;
  letter-spacing: 0.4px;
}
.portal-count {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  background: rgba(255, 253, 247, 0.82);
  border-radius: 999px;
  padding: 4px 12px 4px 9px;
  font-size: 12.5px;
  font-weight: 700;
  width: fit-content;
}
.portal-count svg {
  width: 13px;
  height: 13px;
  fill: #ffcf5c;
}
.portal-cta {
  margin-top: 20px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  width: fit-content;
  padding: 10px 22px;
  border-radius: 999px;
  font-size: 14.5px;
  font-weight: 800;
  color: #fff;
  letter-spacing: 0.5px;
  transition: transform 0.2s, filter 0.2s;
}
.portal-cta span {
  font-family: 'Baloo 2', var(--font-body);
  transition: transform 0.2s;
}
.portal:hover .portal-cta span {
  transform: translateX(4px);
}
.portal.recorder .portal-cta {
  background: #2f8f72;
  box-shadow: 0 4px 0 #216b55;
}
.portal.guitar .portal-cta {
  background: #dd7557;
  box-shadow: 0 4px 0 #b4583e;
}
.portal-cta:active {
  transform: translateY(2px);
}

.my-board {
  margin-top: 22px;
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 14px;
  animation: rise 0.8s 0.2s ease both;
}
.board-card {
  background: #fffdf7;
  border: 2px solid #f1e3cd;
  border-radius: 22px;
  padding: 15px 18px 14px;
  box-shadow: 0 5px 0 rgba(206, 176, 132, 0.2), 0 12px 22px rgba(120, 96, 60, 0.06);
}
.board-kicker {
  font-family: 'Baloo 2', var(--font-body);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 2.5px;
  color: #3d8468;
  opacity: 0.72;
}
.board-title {
  margin-top: 2px;
  font-family: var(--font-cute);
  font-size: 21px;
  letter-spacing: 1px;
  line-height: 1.3;
  color: #4b4037;
}
.board-text {
  margin: 5px 0 8px;
  font-size: 13px;
  color: #5f5345;
  line-height: 1.7;
}
.board-text.muted {
  color: #7a6c59;
}
.board-foot {
  font-size: 12px;
  font-weight: 600;
  color: #7a6c59;
}
.continue-song {
  margin-top: 4px;
  font-family: var(--font-cute);
  font-size: 20px;
  letter-spacing: 0.5px;
  line-height: 1.35;
  color: #4b4037;
}
.continue-credit {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 8px 2px;
  border-radius: 999px;
  background: #f7efe2;
  color: #6f6252;
  font-family: var(--font-body);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0;
  vertical-align: middle;
  white-space: nowrap;
}
.continue-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 16px;
  border-radius: 999px;
  background: #2f8f72;
  color: #fff;
  text-decoration: none;
  font-size: 13px;
  font-weight: 800;
  box-shadow: 0 3px 0 #216b55;
  transition: transform 0.15s, filter 0.15s;
}
.continue-btn.ghost {
  background: #fffdf7;
  color: #2f8f72;
  border: 2px solid #b2e2ca;
  box-shadow: 0 3px 0 rgba(151, 207, 178, 0.35);
}
.continue-btn:hover {
  transform: translateY(-2px);
  filter: brightness(1.03);
}
.board-link {
  grid-column: 1 / -1;
  justify-self: center;
  margin-top: 2px;
  padding: 7px 18px;
  border-radius: 999px;
  background: #fffdf7;
  border: 2px solid #c9ebd9;
  color: #2f6f59;
  text-decoration: none;
  font-size: 13px;
  font-weight: 700;
  box-shadow: 0 3px 0 rgba(151, 207, 178, 0.35);
  transition: transform 0.15s, border-color 0.15s;
}
.board-link:hover {
  transform: translateY(-2px);
  border-color: #2f8f72;
}
@media (max-width: 760px) {
  .my-board {
    grid-template-columns: 1fr;
    gap: 11px;
    margin-top: 16px;
  }
  .board-card {
    padding: 12px 15px 12px;
    border-radius: 19px;
  }
  .board-title {
    font-size: 19px;
  }
  .board-link {
    font-size: 12px;
    padding: 6px 14px;
    text-align: center;
  }
  .portals {
    grid-template-columns: 1fr;
    gap: 18px;
  }
  .wrap {
    padding: calc(34px + var(--safe-top)) calc(16px + var(--safe-right)) calc(26px + var(--safe-bottom))
      calc(16px + var(--safe-left));
    justify-content: flex-start;
  }
  .portal {
    min-height: 0;
    padding: 24px 22px 22px;
    border-radius: 26px;
  }
  .head {
    margin-bottom: 26px;
  }
  h1 {
    font-size: clamp(32px, 9.6vw, 46px);
  }
  h1 small {
    display: block;
    margin: 2px 0 0;
    font-size: 0.68em;
  }
  .sub {
    font-size: 13.5px;
    line-height: 1.7;
    padding: 0 8px;
  }
  .portal-icon {
    width: 70px;
    height: 70px;
  }
  .portal-icon :deep(svg) {
    width: 46px;
    height: 46px;
  }
  .portal-name {
    font-size: 30px;
  }
  .portal-desc {
    font-size: 13px;
    margin-top: 16px;
  }
  .cloud.c1 {
    width: 120px;
  }
  .cloud.c2 {
    width: 90px;
  }
}
</style>
