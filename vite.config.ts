import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), svelte()],
  build: {
    // No sourcemaps in production payloads; the Svelte runtime is split
    // into a long-lived vendor chunk so cache stays warm across deploys
    // (points 13/14 in docs/PERFORMANCE.md). Level data and editor
    // components are split further via dynamic import() in App.svelte.
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/svelte')) return 'vendor-svelte';
        },
      },
    },
  },
})
