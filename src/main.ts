import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { initPerfMonitoring } from './lib/perf'

initPerfMonitoring()

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app
