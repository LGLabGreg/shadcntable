import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/postcss'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import path from 'node:path'
import { defineConfig } from 'vite'

const repo = path.resolve(import.meta.dirname, '../..')

export default defineConfig({
  root: path.resolve(import.meta.dirname, 'app'),
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  // Vite can't read the plugin by name, as the website's config gives it.
  css: { postcss: { plugins: [tailwindcss()] } },
  resolve: { alias: { '@': repo } },
  build: {
    outDir: path.resolve(repo, 'node_modules/.cache/grid-pages'),
    emptyOutDir: true,
    rollupOptions: {
      input: [
        'agent.html',
        'bench.html',
        'cells.html',
        'columns.html',
        'edit.html',
        'filters.html',
        'groups.html',
        'layout.html',
        'pivot.html',
        'ranges.html',
        'rows.html',
        'server.html',
        'test.html',
        'views.html',
      ].map((page) => path.resolve(import.meta.dirname, 'app', page)),
    },
  },
})
