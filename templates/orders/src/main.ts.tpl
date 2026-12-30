import { createApp } from 'vue'
import { createPinia } from 'pinia'
import 'ant-design-vue/dist/reset.css'
import '@mistora/ui/style.css'
import App from './App.vue'
import { appTitle } from './app.config'
import { createAppRouter } from './router'

const pinia = createPinia()
const router = createAppRouter()
const app = createApp(App).use(pinia).use(router)

router.afterEach((to, _from, failure) => {
  if (!failure) document.title = to.meta.title ? `${to.meta.title} · ${appTitle}` : appTitle
})

await router.isReady()
app.mount('#app')
