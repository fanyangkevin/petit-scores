<template>
  <div class="sheet">
    <div class="bars-grid">
      <div v-for="(bar, barIndex) in bars" :key="barIndex" class="bar">
        <span class="barnum">第 {{ barIndex + 1 }} 小节</span>
        <div class="beats" :class="{ wrap: bar.wrap }">
          <div v-for="beat in bar.beats" :key="beat.no" class="beat" :class="beat.beatClass">
            <span class="beat-no">{{ beat.no }}</span>
            <div class="units">
              <div
                v-for="(unit, index) in beat.units"
                :key="index"
                class="unit"
                :class="unit.unitClass"
                :data-start="unit.start"
                :data-dur="unit.dur"
                :data-key="unit.key || undefined"
                :title="unit.title"
              >
                <template v-if="unit.hold">–</template>
                <template v-else-if="unit.rest">·</template>
                <template v-else>
                  <span class="note-main" :class="unit.noteClass">{{ unit.primary }}</span>
                  <span class="note-deg">{{ unit.secondary }}</span>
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

const props = defineProps<{
  rows: string[]
  instrument: Instrument
  notation?: Notation
}>()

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
}
.barnum {
  position: absolute;
  top: 4px;
  left: 9px;
  font-size: 9.5px;
  color: #b7ac98;
  font-family: ui-monospace, Menlo, monospace;
  letter-spacing: 0.3px;
}
.beats {
  display: flex;
  align-items: stretch;
  gap: 4px;
  width: 100%;
}
.beats.wrap {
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
  font-size: 8px;
  color: #c1b6a2;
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
.note-deg {
  font-size: 8px;
  color: #b1a794;
  line-height: 1.1;
  margin-top: 1px;
  font-family: ui-monospace, Menlo, monospace;
}
.note-main.gchord {
  color: #4a3780;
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
