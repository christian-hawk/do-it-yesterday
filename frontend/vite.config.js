import { defineConfig } from 'vite'

export default defineConfig({
  root: '.', // keeps index.html in project root
  build: {
    outDir: 'dist',
    target: 'esnext',
  },
});
