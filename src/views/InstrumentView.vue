<template>
  <div class="instrument-page" :style="{ '--accent': meta.accent, '--grad-a': meta.gradA, '--grad-b': meta.gradB, '--grad-c': meta.gradC }">
    <header class="hero">
      <div class="hero-deco" aria-hidden="true">
        <span class="blob b1" />
        <span class="blob b2" />
        <svg class="hstar hs1" viewBox="0 0 24 24"><path d="M12 0c1.1 7.2 4.8 10.9 12 12-7.2 1.1-10.9 4.8-12 12-1.1-7.2-4.8-10.9-12-12 7.2-1.1 10.9-4.8 12-12z" /></svg>
        <svg class="hstar hs2" viewBox="0 0 24 24"><path d="M12 0c1.1 7.2 4.8 10.9 12 12-7.2 1.1-10.9 4.8-12 12-1.1-7.2-4.8-10.9-12-12 7.2-1.1 10.9-4.8 12-12z" /></svg>
      </div>
      <div class="hwrap">
        <RouterLink class="backlink" :to="{ name: 'landing' }">← 返回曲谱馆首页</RouterLink>
        <div class="hero-top">
          <div class="iconwrap" v-html="meta.icon" />
          <div>
            <div class="kicker">{{ meta.en }} · PETIT PLANET</div>
            <h1>星布谷地 · {{ meta.name }}</h1>
            <div class="hdesc">{{ meta.desc }}</div>
          </div>
        </div>
        <div class="hero-stats">
          <span class="statpill">共 {{ songs.length }} {{ meta.countLabel }}</span>
          <span class="statpill">点进喜欢的分类；歌手可在「全部曲谱」里筛选</span>
        </div>
        <RouterLink class="allbtn" :to="{ name: 'all', params: { inst: inst } }">
          打开{{ meta.name }}全部曲谱 →
        </RouterLink>
      </div>
    </header>

    <main>
      <section v-for="group in groups" :key="group.top" class="section">
        <div class="section-head">
          <h2>{{ TOP_LABEL[group.top] }}</h2>
          <span>{{ SECTION_DESC[group.top] }}</span>
        </div>
        <div class="grid">
          <RouterLink
            v-for="item in group.folders"
            :key="item.folder"
            class="tile"
            :to="{ name: 'category', params: { inst, top: item.top, sub: item.sub } }"
          >
            <span class="arrow">→</span>
            <div class="name">{{ item.name }}</div>
            <div class="cnt">{{ item.count }} 首</div>
            <div class="preview">{{ item.songs.slice(0, 5).map((s) => s.title).join(' · ') }}</div>
          </RouterLink>
        </div>
      </section>

      <SiteFooter />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import type { Instrument } from '../types/song'
import { INSTRUMENT_META, SECTION_DESC, TOP_LABEL } from '../lib/constants'
import { folderGroups, songsByInstrument } from '../composables/useLibrary'
import SiteFooter from '../components/SiteFooter.vue'

const route = useRoute()
const inst = computed<Instrument>(() => (route.params.inst === 'guitar' ? 'guitar' : 'recorder'))
const meta = computed(() => INSTRUMENT_META[inst.value])
const songs = computed(() => songsByInstrument(inst.value))
const groups = computed(() => folderGroups(inst.value))
</script>

<style scoped>
.instrument-page {
  min-height: 100vh;
  min-height: 100dvh;
  background: #fff8ea;
  color: #4b4037;
}
.hero {
  position: relative;
  overflow: hidden;
  padding: calc(26px + var(--safe-top)) calc(22px + var(--safe-right)) 40px calc(22px + var(--safe-left));
  background: linear-gradient(180deg, var(--grad-b) 0%, #fff8ea 100%);
}
.hero-deco {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.blob {
  position: absolute;
  border-radius: 50%;
  background: var(--grad-c);
  opacity: 0.75;
}
.blob.b1 {
  width: 280px;
  height: 280px;
  right: -70px;
  top: -110px;
}
.blob.b2 {
  width: 170px;
  height: 170px;
  left: 30%;
  bottom: -100px;
  opacity: 0.5;
}
.hstar {
  position: absolute;
  fill: #ffcf5c;
  opacity: 0.9;
}
.hstar.hs1 {
  width: 24px;
  top: 58px;
  right: 16%;
}
.hstar.hs2 {
  width: 16px;
  top: 30px;
  right: 27%;
  opacity: 0.7;
}
.hwrap {
  max-width: 1120px;
  margin: 0 auto;
  position: relative;
  z-index: 2;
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
  border: 2px solid #f1e3cd;
  padding: 6px 14px;
  border-radius: 999px;
  box-shadow: 0 3px 0 rgba(196, 164, 118, 0.22);
  transition: transform 0.15s, box-shadow 0.15s;
}
.backlink:hover {
  transform: translateY(-2px);
  box-shadow: 0 5px 0 rgba(196, 164, 118, 0.22);
}
.hero-top {
  display: flex;
  align-items: center;
  gap: 22px;
  margin-top: 24px;
  flex-wrap: wrap;
}
.iconwrap {
  width: 104px;
  height: 104px;
  border-radius: 50%;
  background: #fffdf7;
  border: 3px solid var(--accent);
  box-shadow: 0 6px 0 rgba(120, 100, 70, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  flex: none;
}
.kicker {
  font-family: 'Baloo 2', var(--font-body);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 3px;
  color: var(--accent);
  opacity: 0.72;
}
h1 {
  margin: 2px 0 5px;
  font-family: var(--font-cute);
  font-weight: 400;
  font-size: clamp(32px, 4.8vw, 50px);
  letter-spacing: 2px;
  line-height: 1.2;
  color: #4b4037;
  text-shadow: 0 2px 0 #fffdf7;
}
.hdesc {
  font-size: 14px;
  color: #7e6f5e;
  max-width: 680px;
}
.hero-stats {
  margin-top: 18px;
  display: flex;
  gap: 9px;
  flex-wrap: wrap;
}
.statpill {
  background: #fffdf7;
  border: 2px solid #f1e3cd;
  border-radius: 999px;
  padding: 5px 14px;
  font-size: 12.5px;
  font-weight: 600;
  color: #7e6f5e;
}
.allbtn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 20px;
  background: var(--accent);
  color: #fff;
  text-decoration: none;
  padding: 10px 22px;
  border-radius: 999px;
  font-weight: 800;
  font-size: 14px;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.16);
  transition: transform 0.16s, box-shadow 0.16s;
}
.allbtn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 0 rgba(0, 0, 0, 0.16);
}
.allbtn:active {
  transform: translateY(2px);
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.16);
}
main {
  max-width: 1120px;
  margin: 4px auto 0;
  padding: 0 calc(22px + var(--safe-right)) calc(70px + var(--safe-bottom)) calc(22px + var(--safe-left));
  position: relative;
  z-index: 3;
}
.section {
  margin-bottom: 32px;
}
.section-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin: 0 0 14px;
}
.section-head h2 {
  margin: 0;
  font-family: var(--font-cute);
  font-weight: 400;
  font-size: 24px;
  letter-spacing: 1px;
  color: #4b4037;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.section-head h2::before {
  content: '';
  width: 16px;
  height: 16px;
  background: var(--accent);
  border-radius: 6px 6px 6px 2px;
  transform: rotate(-8deg);
  opacity: 0.8;
}
.section-head span {
  font-size: 12.5px;
  color: #7a6c59;
  background: #fffdf7;
  border: 1.5px solid #f1e3cd;
  border-radius: 999px;
  padding: 3px 12px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 16px;
}
.tile {
  display: block;
  background: #fffdf7;
  border: 2px solid #f3e6d2;
  border-radius: 24px;
  padding: 20px 22px 18px;
  text-decoration: none;
  color: inherit;
  box-shadow: 0 6px 0 rgba(206, 176, 132, 0.22), 0 14px 24px rgba(120, 96, 60, 0.06);
  transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.22s, border-color 0.22s;
  position: relative;
  overflow: hidden;
}
.tile:hover {
  transform: translateY(-5px) rotate(-0.6deg);
  border-color: var(--accent);
  box-shadow: 0 10px 0 rgba(206, 176, 132, 0.22), 0 20px 30px rgba(120, 96, 60, 0.1);
}
.tile:active {
  transform: translateY(-1px) scale(0.99);
}
.tile .name {
  font-family: var(--font-cute);
  font-size: 23px;
  font-weight: 400;
  letter-spacing: 0.5px;
  line-height: 1.3;
  padding-right: 34px;
}
.tile .cnt {
  display: inline-block;
  font-family: 'Baloo 2', var(--font-body);
  font-size: 12px;
  font-weight: 700;
  color: var(--accent);
  background: var(--grad-c);
  border-radius: 999px;
  padding: 1px 10px;
  margin: 4px 0 10px;
}
.tile .preview {
  font-size: 12.5px;
  color: #7a6c59;
  line-height: 1.9;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}
.tile .arrow {
  position: absolute;
  right: 16px;
  top: 18px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--grad-c);
  color: var(--accent);
  font-family: 'Baloo 2', var(--font-body);
  font-size: 16px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.25s;
}
.tile:hover .arrow {
  transform: translateX(3px);
}
@media (max-width: 640px) {
  .hero {
    padding: calc(20px + var(--safe-top)) calc(16px + var(--safe-right)) 30px calc(16px + var(--safe-left));
  }
  .iconwrap {
    width: 80px;
    height: 80px;
  }
  .iconwrap :deep(svg) {
    width: 62px;
    height: 62px;
  }
  main {
    padding: 0 calc(14px + var(--safe-right)) calc(46px + var(--safe-bottom)) calc(14px + var(--safe-left));
  }
  .tile {
    padding: 16px 18px 15px;
  }
  .hdesc {
    font-size: 13px;
    line-height: 1.75;
  }
}
</style>
