import { createRouter, createWebHashHistory } from 'vue-router'
import LandingView from '../views/LandingView.vue'
import InstrumentView from '../views/InstrumentView.vue'
import CategoryView from '../views/CategoryView.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'landing', component: LandingView },
    { path: '/:inst(recorder|guitar)', name: 'instrument', component: InstrumentView },
    { path: '/:inst(recorder|guitar)/all', name: 'all', component: CategoryView, props: { all: true } },
    { path: '/:inst(recorder|guitar)/:top/:sub', name: 'category', component: CategoryView },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

export default router
