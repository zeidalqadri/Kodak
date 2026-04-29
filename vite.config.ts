import { defineConfig } from 'vite';
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.json';

export default defineConfig({
  plugins: [
    svelte({
      preprocess: vitePreprocess(),
    }),
    crx({ manifest }),
  ],
  resolve: {
    alias: {
      $lib: '/src/lib',
    },
  },
});
