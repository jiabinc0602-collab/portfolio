import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const pages = ['index.html', 'about.html'];

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: pages.map((page) => fileURLToPath(new URL(page, import.meta.url))),
    },
  },
});
