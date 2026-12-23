<template>
  <div class="site-footer" :class="{ dark }">
    <div>仅供学习交流，原曲版权归原作者所有。</div>
    <div class="copyright">
      © 2026 {{ AUTHOR_NAME }} · 版权所有
      <a :href="AUTHOR_GITHUB" target="_blank" rel="noopener">GitHub @fanyangkevin</a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { AUTHOR_GITHUB, AUTHOR_NAME } from '../lib/constants'

defineProps<{ dark?: boolean }>()
</script>

<style scoped>
.site-footer {
  text-align: center;
  color: #9b8e7c;
  font-size: 12.5px;
  padding: 30px 10px 16px;
  line-height: 1.8;
}
.site-footer.dark {
  color: #9b8e7c;
  margin-top: 34px;
}
.copyright {
  margin-top: 6px;
  color: #8b7c69;
  font-weight: 700;
  letter-spacing: 0.3px;
}
.site-footer.dark .copyright {
  margin-top: 8px;
  color: #8b7c69;
  letter-spacing: 0.4px;
}
.site-footer a {
  color: #2f8f72;
  text-decoration: none;
  font-weight: 700;
}
.site-footer a:hover {
  text-decoration: underline;
}
</style>
