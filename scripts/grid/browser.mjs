// Builds the pages in `app` and opens them in Chromium.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { build, preview } from 'vite'

const configFile = path.resolve(import.meta.dirname, 'vite.config.mts')

// Playwright isn't a dependency, because only these scripts need it. An install
// for the whole machine is enough: `npm install -g playwright`.
export function loadPlaywright() {
  const global = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim()
  for (const from of [import.meta.filename, path.join(global, '_')]) {
    try {
      return createRequire(from)('playwright')
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('Playwright is missing. Run `npm install -g playwright`.')
}

export async function openBrowser() {
  await build({ configFile, logLevel: 'error' })
  const server = await preview({ configFile, logLevel: 'error', preview: { port: 0 } })
  const { port } = server.httpServer.address()
  const browser = await loadPlaywright().chromium.launch()
  return {
    browser,
    url: `http://localhost:${port}`,
    close: async () => {
      await browser.close()
      await server.close()
    },
  }
}
