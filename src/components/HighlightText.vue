<template>
  <span class="hl-text">
    <template v-for="(seg, index) in segments" :key="index">
      <mark v-if="seg.hit" class="hl-hit">{{ seg.text }}</mark>
      <template v-else>{{ seg.text }}</template>
    </template>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { highlightText } from '../lib/search'

const props = withDefaults(
  defineProps<{
    text: string
    tokens?: string[]
    titleChars?: [string, string][]
  }>(),
  { tokens: () => [], titleChars: undefined },
)

const segments = computed(() => highlightText(props.text, props.tokens, props.titleChars))
</script>

<style scoped>
.hl-text {
  white-space: pre-wrap;
}
.hl-hit {
  background: #ffe28a;
  color: inherit;
  padding: 0 1px;
  border-radius: 4px;
  box-shadow: 0 1px 0 rgba(196, 145, 30, 0.25);
}
</style>
