<template>
  <footer class="site-footer" :class="{ dark }">
    <div class="disclaimer">
      <p>
        本站为个人爱好者制作的非官方曲谱工具，与米哈游（miHoYo）及其关联公司，以及《星布谷地》游戏官方及其关联方没有任何关联、合作、赞助或授权关系。
      </p>
      <p>
        页面中涉及的歌曲、游戏名称、角色及相关内容的著作权等权利归其各自权利人所有。曲谱由爱好者整理，仅供学习、交流与个人练习使用，请勿用于商业用途；如相关权利人认为内容不妥，请通过
        <a :href="`${REPO_URL}/issues`" target="_blank" rel="noopener noreferrer">项目仓库</a>
        联系删除。
      </p>
    </div>
    <div class="copyright">© 2026 星布谷地 · 曲谱馆 · 非官方粉丝项目</div>
  </footer>
</template>

<script setup lang="ts">
import { REPO_URL } from '../lib/constants'

defineProps<{ dark?: boolean }>()
</script>

<style scoped>
.site-footer {
  text-align: center;
  color: #7a6c59;
  font-size: 12.5px;
  padding: 30px 16px 18px;
  line-height: 1.8;
}
.site-footer.dark {
  color: #7a6c59;
  margin-top: 34px;
}
.disclaimer {
  max-width: 760px;
  margin: 0 auto;
  padding: 12px 16px;
  border-radius: 14px;
  background: rgba(255, 253, 247, 0.72);
  border: 1.5px dashed #e8d9c0;
  font-size: 11.5px;
  line-height: 1.75;
  color: #7a6c59;
}
.disclaimer p {
  margin: 0;
}
.disclaimer p + p {
  margin-top: 4px;
}
.disclaimer a {
  color: #2f8f72;
  font-weight: 700;
  text-decoration: none;
}
.disclaimer a:hover {
  text-decoration: underline;
}
.copyright {
  margin-top: 10px;
  color: #6f6252;
  font-weight: 700;
  letter-spacing: 0.3px;
}
.site-footer.dark .copyright {
  margin-top: 8px;
  color: #6f6252;
  letter-spacing: 0.4px;
}
</style>
