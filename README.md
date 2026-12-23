# petit-scores

《星布谷地》竖笛与吉他按键谱站点。

## 功能

- 首页分为竖笛馆和吉他馆
- 曲谱按热门与有梗、二次元、歌单、民谣与童谣、其他分区，歌手可通过筛选和搜索查看
- 每行显示两小节，标出拍号、延音、休止和等分拍
- 曲谱卡片支持在字母键位与数字键位之间切换显示
- 点击音符试听，使用竖笛采样音色，支持整曲播放、逐拍高亮和节拍器
- 吉他谱直接显示和弦名
- 支持搜索、难度筛选与创作者（歌手 / 作曲 / 制作人）筛选
- 分类页支持按难度升序或降序排序，默认难度从低到高
- 曲谱分类页提供节奏练习浮层，可用键盘或按钮按键跟弹，并统计判定与得分

## 曲库

`src/data/songs.json` 包含 336 首曲谱：竖笛 323 首，吉他 13 首。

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
│   └── audio/                 # 竖笛单音采样
└── src/
    ├── main.ts
    ├── App.vue
    ├── router/index.ts
    ├── data/songs.json
    ├── types/song.ts
    ├── lib/
    │   ├── constants.ts
    │   ├── sheet.ts
    │   └── audio.ts
    ├── composables/
    │   ├── useLibrary.ts
    │   └── useMetronome.ts
    ├── components/
    │   ├── PitchLegend.vue
    │   ├── ScoreCard.vue
    │   ├── SheetGrid.vue
    │   └── SiteFooter.vue
    ├── views/
    │   ├── LandingView.vue
    │   ├── InstrumentView.vue
    │   └── CategoryView.vue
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

## 许可证

- 项目代码以 [MIT License](./LICENSE) 开源，版权归 fykevin 所有。
- `src/data/songs.json` 中的曲谱内容仅供学习交流，原曲版权归原作者及投稿者所有，不包含在 MIT 许可证内。
- 页面使用的字体遵循各自的开源字体许可证。
- 竖笛单音采样为 CC0 公共领域素材。

## 版权

© 2026 fykevin · <https://github.com/fanyangkevin>
