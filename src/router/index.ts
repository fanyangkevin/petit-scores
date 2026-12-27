import { createRouter, createWebHashHistory } from 'vue-router'

// 视图按路由懒加载：首屏只加载落地页相关代码，分类 / 训练场按需拉取
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'landing', component: () => import('../views/LandingView.vue') },
    { path: '/:inst(recorder|guitar)', name: 'instrument', component: () => import('../views/InstrumentView.vue') },
    {
      path: '/:inst(recorder|guitar)/all',
      name: 'all',
      component: () => import('../views/CategoryView.vue'),
      props: { all: true },
    },
    { path: '/:inst(recorder|guitar)/:top/:sub', name: 'category', component: () => import('../views/CategoryView.vue') },
    { path: '/search', name: 'search', component: () => import('../views/SearchView.vue') },
    { path: '/me', name: 'me', component: () => import('../views/MyView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior(_to, _from, savedPosition) {
    // 浏览器前进 / 后退时恢复原滚动位置
    if (savedPosition) return savedPosition
    return { top: 0 }
  },
})

export default router
