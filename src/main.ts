import { createApp } from 'vue'
import { createPinia } from 'pinia'
import 'ant-design-vue/dist/reset.css'
import '@mistora/ui/style.css'
import App from './App.vue'
import { createAppRouter } from './router'

const pinia = createPinia()
const router = createAppRouter(pinia)
const app = createApp(App).use(pinia).use(router)

router.afterEach((to, _from, failure) => {
  if (!failure) document.title = `${to.meta.title} · Mistora Admin`
})

await router.isReady()
app.mount('#app')
