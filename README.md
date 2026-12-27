# petit-scores

《星布谷地》竖笛与吉他按键谱站点。

## 功能

- 首页分为竖笛馆和吉他馆，并展示今日练习概览、继续练习入口与「我的谱本」入口
- 曲谱按热门与有梗、二次元、歌单、民谣与童谣、其他分区，歌手可通过筛选和搜索查看
- 每行显示两小节，标出拍号、延音、休止和等分拍
- 曲谱卡片可折叠：竖笛谱可在字母键位与数字键位之间切换，吉他谱可在按键与和弦名称之间切换
- 点击音符试听，使用竖笛采样音色，支持整曲播放、逐拍高亮和节拍器
- 整曲播放提供 0.5x–2x 倍速滑块，播放中可随时调整倍速，并在浏览器本地记住上次设置
- 适配手机浏览器状态栏与刘海安全区：页面顶部配色随页面变化并写入 `theme-color`，支持 `viewport-fit=cover` 与安全区内边距
- 吉他谱默认大字显示实际按键、小字标注对应和弦；切换后大字为和弦名称、小字为按键
- 顶部全局搜索框：实时联想全部竖笛与吉他曲谱（中文 / 拼音全拼 / 首字母），支持键盘 ↑↓ 选择、Enter 进入搜索结果页；分类页内仍支持中文、拼音全拼与首字母搜索与高亮，以及难度、创作者、标签筛选
- 支持按默认推荐、难度、BPM、小节数排序，筛选条件写入链接后可复制分享
- 曲谱卡片支持收藏与标记已学会；「我的谱本」集中展示收藏、已学会、最近练习与历史成绩，数据保存在浏览器本地
- 曲谱分类页提供节奏练习浮层，可用键盘或按钮按键跟弹，并统计判定与得分
- 节奏练习支持 0.5x / 0.75x / 1x 速度、AB 小节循环、只提示 / 隐藏键位 / 只显当前等模式
- 节奏练习采用「谱面 + 跑道」双视图，训练时高亮当前音；每首曲子的最佳得分、最高连击、最佳准确率与历史练习记录保存在浏览器本地
- 节奏练习适配手机竖屏与横屏：横屏时跑道与谱面并排、按键横向展开；支持一键尝试切换横竖屏，浏览器不支持自动旋转时提示手动旋转

## 曲库

`src/data/songs.json` 包含 271 首曲谱：竖笛 253 首，吉他 18 首。

## 谱面记号

| 记号 | 说明 |
| --- | --- |
| `A`–`L` | 一个音，占 1 拍 |
| `-` | 延长上一个音，不重新按键，可跨小节 |
| `0` | 休止 |
| `[AS]` | 括号内记号平分 1 拍 |
| `\|` | 小节线 |

## 目录

```text
.
├── index.html
├── LICENSE
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   └── audio/                 # 竖笛七音（C4–B4）单音采样
├── scripts/
│   ├── gen-pinyin.mjs         # 生成拼音检索索引
│   └── validate-songs.mjs     # 曲库数据校验
└── src/
    ├── main.ts
    ├── App.vue
    ├── router/index.ts
    ├── data/
    │   ├── songs.json
    │   └── pinyin.json        # 由 gen-pinyin.mjs 生成
    ├── types/
    │   └── song.ts
    ├── lib/
    │   ├── constants.ts
    │   ├── sheet.ts
    │   ├── audio.ts
    │   ├── search.ts
    │   └── practice.ts
    ├── composables/
    │   ├── useLibrary.ts
    │   ├── useMetronome.ts
    │   ├── usePrefs.ts
    │   ├── usePractice.ts
    │   └── useProfile.ts
    ├── components/
    │   ├── PitchLegend.vue
    │   ├── SiteHeader.vue
    │   ├── ScoreCard.vue
    │   ├── SheetGrid.vue
    │   ├── HighlightText.vue
    │   ├── RhythmTrainer.vue
    │   └── SiteFooter.vue
    ├── views/
    │   ├── LandingView.vue
    │   ├── InstrumentView.vue
    │   ├── CategoryView.vue
    │   ├── SearchView.vue
    │   └── MyView.vue
    └── styles/base.css
```

## 路由

使用 Hash 路由：

| 路由 | 页面 |
| --- | --- |
| `#/` | 首页 |
| `#/recorder`、`#/guitar` | 竖笛馆 / 吉他馆 |
| `#/recorder/all`、`#/guitar/all` | 全部曲谱 |
| `#/recorder/hot/meme` | 分类页 |
| `#/search?q=关键词` | 全站搜索结果页 |
| `#/me` | 我的谱本 |

## 免责声明

- 本项目为个人爱好者制作的**非官方**曲谱工具，与米哈游（miHoYo）及其关联公司，以及《星布谷地》游戏官方及其关联方**没有任何关联、合作、赞助或授权关系**。
- 页面中涉及的歌曲、游戏名称、角色及相关内容的著作权等权利均归其各自权利人所有。
- 曲谱由爱好者整理，仅供学习、交流与个人练习使用，请勿用于商业用途；如相关权利人认为内容不妥，请通过仓库 Issues 联系删除。

## 许可证

- 项目代码以 [MIT License](./LICENSE) 开源，版权归 fykevin 所有。
- `src/data/songs.json` 中的曲谱内容仅供学习交流，原曲版权归原作者及投稿者所有，不包含在 MIT 许可证内。
- 页面使用的字体遵循各自的开源字体许可证。
- 竖笛单音采样为 CC0 公共领域素材。

## 版权

© 2026 fykevin · <https://github.com/fanyangkevin>
