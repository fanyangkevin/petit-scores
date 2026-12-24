<template>
  <div class="sheet" :class="{ masked: mask }">
    <div class="bars-grid">
      <div v-for="(bar, barIndex) in bars" :key="barIndex" class="bar">
        <span class="barnum">第 {{ barIndex + 1 }} 小节</span>
        <div class="beats" :class="{ wrap: bar.wrap, 'has-long': bar.beats.some((b) => b.long) }">
          <div v-for="beat in bar.beats" :key="beat.no" class="beat" :class="beat.beatClass">
            <span class="beat-no">{{ beat.no }}</span>
            <div class="units">
              <div
                v-for="(unit, index) in beat.units"
                :key="index"
                class="unit"
                :class="[
                  unit.unitClass,
                  { 'practice-active': practiceStart != null && Math.abs(unit.start - practiceStart) < 0.001 },
                ]"
                :data-start="unit.start"
                :data-dur="unit.dur"
                :data-key="unit.key || undefined"
                :title="mask ? undefined : unit.title"
                :tabindex="unit.key && !mask ? 0 : undefined"
                :role="unit.key && !mask ? 'button' : undefined"
                :aria-label="unit.key && !mask ? unit.title : undefined"
              >
                <template v-if="unit.hold">–</template>
                <template v-else-if="unit.rest">·</template>
                <template v-else-if="mask">
                  <span class="note-main masked-note">?</span>
                </template>
                <template v-else>
                  <span class="note-main" :class="unit.noteClass">{{ unit.primary }}</span>
                  <span class="note-deg" :class="unit.secondaryClass">{{ unit.secondary }}</span>
                </template>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Instrument } from '../types/song'
import { buildRenderBars, type Notation } from '../lib/sheet'

const props = withDefaults(
  defineProps<{
    rows: string[]
    instrument: Instrument
    notation?: Notation
    /** 节奏练习中当前音对应的起始拍，用于高亮谱面 */
    practiceStart?: number | null
    /** 隐藏键位模式：遮住谱面上的按键字母 */
    mask?: boolean
  }>(),
  { notation: 'letter', practiceStart: null, mask: false },
)

const bars = computed(() => buildRenderBars(props.rows, props.instrument, props.notation))
</script>

<style scoped>
.sheet {
  margin: 10px auto 0;
  max-width: 780px;
}
.bars-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  align-items: start;
}
.bar {
  position: relative;
  display: flex;
  align-items: center;
  background: #fffaf0;
  border: 2px solid #f3e7d4;
  border-radius: 14px;
  padding: 19px 9px 9px;
  min-height: 78px;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.barnum {
  position: absolute;
  top: 4px;
  left: 9px;
  font-size: 10.5px;
  color: #8c806d;
  font-family: ui-monospace, Menlo, monospace;
  letter-spacing: 0.3px;
}
.beats {
  display: flex;
  align-items: stretch;
  gap: 4px;
  width: 100%;
}
.beats.wrap,
.beats.has-long {
  flex-wrap: wrap;
  row-gap: 6px;
}
.beat {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 56px;
  padding-top: 8px;
  border-radius: 10px;
  background: #fff;
  border: 1.5px solid #f1e4cf;
}
.beats.wrap .beat {
  flex: 1 1 46px;
  min-width: 46px;
}
.beat-no {
  position: absolute;
  top: 2px;
  left: 5px;
  font-size: 9.5px;
  color: #938775;
  font-family: ui-monospace, Menlo, monospace;
  line-height: 1;
}
.units {
  display: flex;
  align-items: stretch;
  justify-content: center;
  width: 100%;
  height: 100%;
}
.unit {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
}
.beat.bracket {
  background: #fff4d2;
  border-color: #f0d99f;
  padding-left: 2px;
  padding-right: 2px;
}
.beat.bracket .unit + .unit {
  border-left: 1px dashed #e2cd98;
}
.beat.bracket.g-beat {
  background: #f0ebfa;
  border-color: #d8cdec;
}
.beat.bracket.g-beat .unit + .unit {
  border-left-color: #d3c6ea;
}
.note-main {
  font-size: 24px;
  font-weight: 700;
  line-height: 1;
  font-family: 'Baloo 2', var(--font-body);
}
.beat.bracket .note-main {
  font-size: 17px;
}
.beat.bracket.n3 .note-main {
  font-size: 15px;
}
.beat.bracket.n4 .note-main {
  font-size: 13px;
}
/* 超过 4 等分的长括号拍：独占一行，用自适应网格展示全部等分单元 */
.beats .beat.long {
  flex: 1 1 100%;
  height: auto;
  min-height: 56px;
  padding: 12px 6px 6px;
}
.beat.long .units {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(20px, 1fr));
  gap: 2px;
  height: auto;
  width: 100%;
}
.beat.long .unit {
  min-height: 28px;
  border: 1px solid rgba(226, 205, 152, 0.35);
}
.beat.long .note-main {
  font-size: 12px;
}
.beat.long .note-deg {
  display: none;
}
.beat.long .unit.hold-unit,
.beat.long .unit.rest-unit {
  font-size: 12px;
}
.note-deg {
  font-size: 9.5px;
  color: #8b7f6c;
  line-height: 1.1;
  margin-top: 1px;
  font-family: ui-monospace, Menlo, monospace;
}
.note-main.gchord {
  color: #4a3780;
  font-size: 20px;
}
.beat.bracket .note-main.gchord {
  font-size: 15px;
}
.note-deg.gchord {
  color: #5b478c;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: -0.2px;
  line-height: 1.1;
  margin-top: 0;
  white-space: nowrap;
}
.note-main.masked-note {
  color: #b3a58f;
  font-size: 20px;
}
.unit.note-unit {
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.06s, background 0.1s;
}
.unit.note-unit:hover {
  background: rgba(255, 255, 255, 0.78);
  box-shadow: 0 1px 4px rgba(60, 50, 30, 0.12);
}
.unit.note-unit:active {
  transform: scale(0.95);
}
.unit.note-unit:focus-visible {
  outline: 2px solid var(--accent, #2f8f72);
  outline-offset: 1px;
}
.unit.hold-unit,
.unit.rest-unit {
  color: #bcb19d;
  font-size: 17px;
  font-weight: 300;
}
.unit.rest-unit {
  font-size: 13px;
  color: #cdc3b1;
}
.beat.hold {
  background: #f8f1e4;
  border-style: dashed;
}
.beat.rest {
  background: #fbf6ec;
  border-style: dotted;
}
.beat.p1 { background: #eef7f1; border-color: #d6eadd; }
.beat.p2 { background: #edf5fb; border-color: #d5e6f3; }
.beat.p3 { background: #f2effc; border-color: #dfd9f4; }
.beat.p4 { background: #fcf1ea; border-color: #f3ded2; }
.beat.p5 { background: #fdf7e6; border-color: #f2e5bf; }
.beat.p6 { background: #ebf7f6; border-color: #cfe9e7; }
.beat.p7 { background: #faeef4; border-color: #efd7e4; }
.note-main.p1 { color: #2f7d59; }
.note-main.p2 { color: #2a76a0; }
.note-main.p3 { color: #5f55b3; }
.note-main.p4 { color: #ad5127; }
.note-main.p5 { color: #a47616; }
.note-main.p6 { color: #1f8181; }
.note-main.p7 { color: #8f3768; }
/* 节奏练习高亮当前音（与整曲播放的 .active 区分） */
.unit.practice-active {
  position: relative;
  z-index: 2;
  background: #f3a33c !important;
  box-shadow: 0 0 0 3px rgba(243, 163, 60, 0.32), 0 3px 8px rgba(160, 96, 20, 0.25);
  transform: scale(1.05);
}
.unit.practice-active .note-main,
.unit.practice-active .note-deg {
  color: #fff !important;
}
.unit.practice-active .note-main.masked-note {
  color: #fff !important;
}
.bar:has(.unit.practice-active) {
  border-color: #f0b666;
  box-shadow: 0 0 0 3px rgba(240, 182, 102, 0.18);
}
/* 播放高亮由父组件直接切换 class */
.unit.active {
  background: var(--accent, #2f8f72) !important;
  box-shadow: 0 0 0 3px var(--accent-soft, #e3f5eb);
}
.unit.active .note-main,
.unit.active .note-deg {
  color: #fff !important;
}
.beat.playing-beat {
  border-color: var(--accent, #2f8f72);
  box-shadow: 0 0 0 3px var(--accent-soft, #e3f5eb);
}
@media (max-width: 640px) {
  .bars-grid {
    grid-template-columns: 1fr;
    gap: 8px;
  }
  .bar {
    padding: 17px 7px 7px;
    min-height: 68px;
  }
  .beats {
    gap: 3px;
  }
}
</style>
