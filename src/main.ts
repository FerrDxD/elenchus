import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { initPerfMonitoring } from './lib/perf'

initPerfMonitoring()

const target = document.getElementById('app')!
// Svelte 5 appends to the target; clear the inline skeleton explicitly.
target.innerHTML = ''
const app = mount(App, {
  target,
})
;(window as unknown as { __elenchusMounted?: boolean }).__elenchusMounted = true

export default app
