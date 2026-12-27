// Checks the exported website in Chromium, served as Vercel serves it: requests,
// links, axe, keyboard and phone. Run `pnpm build` first.
// `--screenshots=<folder>` saves pictures. `--only=<text>` runs the tests whose
// names have the text.
import assert from 'node:assert/strict'
import { globSync, mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { parseArgs } from 'node:util'

import { loadPlaywright } from '../grid/browser.mjs'
import { serve } from './serve.mjs'

const { values: args } = parseArgs({
  options: { screenshots: { type: 'string' }, only: { type: 'string', default: '' } },
})
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const { out, config, url, close } = await serve()
const browser = await loadPlaywright().chromium.launch()

/** The address of each page in `out/`, such as `/docs/components/sorting`. */
const pages = globSync('**/*.html', { cwd: out })
  .filter((file) => !/^(404|_not-found)\.html$/.test(file))
  .map((file) => `/${file.replace(/\.html$/, '').replace(/^index$/, '')}`)
  .toSorted()
const DATA_TABLE = '/docs/components/data-table'
const AXE_PAGES = [
  '/',
  '/docs',
  DATA_TABLE,
  '/docs/components/data-grid',
  '/docs/components/cell-editing',
  '/docs/components/filter-bar',
  '/docs/components/pivot-tables',
  '/docs/components/sorting',
  '/docs/getting-started/installation',
  '/docs/guides/accessibility',
  '/docs/guides/moving-from-0-3',
  '/docs/guides/ui-sdk-data-table',
  '/no-such-page',
]

const contexts = []

async function open(address, { width = 1280, dark = false, ...options } = {}) {
  const context = await browser.newContext({
    viewport: { width, height: 800 },
    colorScheme: dark ? 'dark' : 'light',
    reducedMotion: 'reduce',
    ...options,
  })
  contexts.push(context)
  const page = await context.newPage()
  const requests = []
  const errors = []
  page.on('request', (request) => requests.push(request.url().replace(url, '')))
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (message) => {
    // The browser logs the 404 of a page that doesn't exist.
    if (message.type() === 'error' && !message.text().includes('404')) {
      errors.push(message.text())
    }
  })
  await page.goto(url + address, { waitUntil: 'networkidle' })
  // A focus ring that fades in has no width yet when a test looks at it.
  await page.addStyleTag({ content: '* { transition: none !important }' })
  return Object.assign(page, { requests, errors })
}

const read = (address) =>
  readFileSync(path.join(out, address === '/' ? 'index.html' : `${address}.html`), 'utf8')
const status = async (address) =>
  (await fetch(url + address, { redirect: 'manual' })).status
const scrollsSideways = (page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement
    return scrollWidth > clientWidth ? scrollWidth - clientWidth : 0
  })
const focused = (page) =>
  page.evaluate(() => document.activeElement?.textContent?.trim() ?? '')
const hasVisibleFocus = (page) =>
  page.evaluate(() => {
    const { outlineStyle, outlineWidth, boxShadow } = getComputedStyle(
      document.activeElement,
    )
    const hasOutline = outlineStyle !== 'none' && parseFloat(outlineWidth) > 0
    return hasOutline || /[1-9]\d*px/.test(boxShadow)
  })

const searchButton = (page) => page.getByRole('button', { name: 'Search the docs' })
const searchInput = (page) => page.getByRole('dialog').getByPlaceholder('Search the docs')
const isFocused = (locator) =>
  locator.evaluate((element) => element === document.activeElement)

const tests = {
  'every page, Markdown file and registry item has an address': async () => {
    assert.ok(pages.length > 30, `only ${pages.length} pages`)
    const files = globSync(['r/*.json', 'docs/**/*.md', '*.txt', '*.xml'], { cwd: out })
    const addresses = [
      ...pages,
      ...pages.filter((page) => page !== '/').map((page) => `${page}.md`),
      ...files.map((file) => `/${file}`),
    ]
    for (const address of addresses) assert.equal(await status(address), 200, address)
  },

  'old and other forms of an address redirect': async () => {
    const redirects = [
      ...config.redirects.map(({ source, destination }) => [source, destination]),
      [`${DATA_TABLE}/`, DATA_TABLE],
      [`${DATA_TABLE}.html`, DATA_TABLE],
    ]
    for (const [from, to] of redirects) {
      const response = await fetch(url + from, { redirect: 'manual' })
      assert.equal(response.status, 308, from)
      assert.equal(response.headers.get('location'), to, from)
      assert.equal(await status(to), 200, to)
    }
  },

  'an address that does not exist shows the 404 page': async () => {
    assert.equal(await status('/docs/nothing'), 404)
    const page = await open('/docs/nothing')
    await page.getByRole('link', { name: /docs/i }).first().waitFor()
  },

  'images and the search index stay in the browser, and scripts keep the default':
    async () => {
      const cache = async (address) =>
        (await fetch(url + address)).headers.get('cache-control')
      assert.equal(await cache('/favicon.ico'), 'public, max-age=604800')
      assert.equal(await cache('/opengraph-image.png'), 'public, max-age=604800')
      assert.equal(await cache('/search.json'), 'public, max-age=3600')
      assert.equal(await cache('/r/data-table.json'), null)
      const [script] = globSync('_next/static/chunks/*.js', { cwd: out })
      assert.equal(await cache(`/${script}`), null)
    },

  'every link goes to a page and a heading that exist': () => {
    const ids = new Map(
      pages.map((page) => {
        const all = [...read(page).matchAll(/ id="([^"]+)"/g)].map(([, id]) => id)
        return [page, all]
      }),
    )
    const files = new Set(globSync('**/*.*', { cwd: out }).map((file) => `/${file}`))
    const broken = []
    for (const page of pages) {
      const headings = ids.get(page).filter((id) => id !== 'content')
      assert.equal(new Set(headings).size, headings.length, `an id twice on ${page}`)
      for (const [, link] of read(page).matchAll(/<a [^>]*?href="([/#][^"]*)"/g)) {
        const [address, hash] = link.split('#')
        const target = address || page
        const isKnown = ids.has(target) || files.has(target)
        if (!isKnown || (hash && !ids.get(target)?.includes(hash))) {
          broken.push(`${link} on ${page}`)
        }
      }
    }
    assert.deepEqual(broken, [])
  },

  'a page asks only for its own files, and for nothing twice': async () => {
    for (const address of ['/', DATA_TABLE]) {
      const page = await open(address)
      await page.waitForTimeout(1000)
      const kinds = {}
      for (const request of page.requests) {
        const kind = request === address ? 'page' : path.extname(request)
        kinds[kind] = (kinds[kind] ?? 0) + 1
      }
      console.log(`  ${address}: ${page.requests.length} requests`, kinds)
      const others = page.requests.filter((request) => !request.startsWith('/'))
      assert.deepEqual(others, [], 'requests to other websites')
      assert.equal(new Set(page.requests).size, page.requests.length, 'a file twice')
      const known = page.requests.every(
        (request) => request === address || request.startsWith('/_next/static/'),
      )
      assert.ok(known, page.requests.join('\n'))
    }
  },

  'moving over links and scrolling asks for nothing': async () => {
    for (const address of ['/', DATA_TABLE]) {
      const page = await open(address)
      const before = page.requests.length
      for (const link of await page.locator('a[href^="/"]:visible').all()) {
        await link.hover()
        await link.focus()
      }
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 400) {
          window.scrollTo(0, y)
          await new Promise((resolve) => setTimeout(resolve, 20))
        }
      })
      await page.waitForTimeout(500)
      assert.deepEqual(page.requests.slice(before), [], address)
    }
  },

  'a page downloads only its own examples': async () => {
    const source = readFileSync('components/mdx/demos.tsx', 'utf8')
    const names = [...source.matchAll(/export const (\w+Demo)\b/g)].map(
      ([, name]) => name,
    )
    const files = new Map(
      [
        ...source.matchAll(
          /import\('@\/(components\/[\w-]+)'\)\.then\(\(module\) => module\.(\w+)/g,
        ),
      ].map(([, file, name]) => [name, file]),
    )
    assert.equal(files.size, names.length)
    const contents = new Map()
    for (const file of globSync('_next/static/chunks/*.js', { cwd: out })) {
      const text = readFileSync(path.join(out, file), 'utf8')
      const found = names.filter((name) => text.includes(`"${name}"`))
      // The list of all examples names every one, and has none of them.
      if (found.length < names.length) contents.set(`/${file}`, found)
    }
    for (const address of pages.filter((page) => page !== '/')) {
      const text = readFileSync(`content${address}.mdx`, 'utf8')
      const own = names.filter((name) => text.includes(`<${name} />`))
      const ownFiles = new Set(own.map((name) => files.get(name)))
      const page = await open(address)
      const loaded = page.requests.flatMap((request) => contents.get(request) ?? [])
      const others = loaded.filter((name) => !ownFiles.has(files.get(name)))
      assert.deepEqual(others, [], address)
      for (const name of own) assert.ok(loaded.includes(name), `${name} on ${address}`)
      assert.deepEqual(page.errors, [], address)
      await page.context().close()
    }
  },

  'axe finds nothing, in light and dark, on a computer and a phone': async () => {
    const found = []
    for (const address of AXE_PAGES) {
      for (const dark of [false, true]) {
        for (const width of [1280, 390]) {
          const page = await open(address, { width, dark })
          await page.addScriptTag({ path: axePath })
          const { violations } = await page.evaluate(() => window.axe.run())
          const where = `${address} at ${width}${dark ? ', dark' : ''}`
          for (const { id, nodes } of violations) {
            found.push(`${where}: ${id} ${nodes.map((node) => node.target).join(' | ')}`)
          }
          assert.deepEqual(page.errors, [], where)
          if (args.screenshots) {
            mkdirSync(args.screenshots, { recursive: true })
            const name = `${address.slice(1).replaceAll('/', '-') || 'home'}-${width}`
            const file = `${name}${dark ? '-dark' : ''}.png`
            await page.screenshot({ path: path.join(args.screenshots, file) })
          }
          await page.context().close()
        }
      }
    }
    assert.deepEqual(found, [])
  },

  'no page scrolls sideways on a phone': async () => {
    const wide = []
    for (const address of [...pages, '/no-such-page']) {
      const page = await open(address, { width: 390 })
      const by = await scrollsSideways(page)
      if (by > 0) wide.push(`${address} by ${by}px`)
      await page.context().close()
    }
    assert.deepEqual(wide, [])
  },

  'the first Tab skips to the content': async () => {
    for (const address of ['/', DATA_TABLE, '/no-such-page']) {
      const page = await open(address)
      await page.keyboard.press('Tab')
      assert.equal(await focused(page), 'Skip to content')
      assert.ok(await hasVisibleFocus(page), 'focus on the skip link')
      await page.keyboard.press('Enter')
      await page.keyboard.press('Tab')
      const isInside = await page.evaluate(
        () => document.activeElement.closest('#content') !== null,
      )
      assert.ok(isInside, address)
    }
  },

  'every stop for Tab shows the focus': async () => {
    for (const address of ['/', '/docs/components/sorting']) {
      const page = await open(address)
      const hidden = []
      for (let stop = 0; stop < 70; stop++) {
        await page.keyboard.press('Tab')
        if (await page.evaluate(() => document.activeElement === document.body)) break
        if (!(await hasVisibleFocus(page))) hidden.push(await focused(page))
      }
      assert.deepEqual(hidden, [], address)
    }
  },

  'the arrow keys scroll a wide table without buttons': async () => {
    const page = await open('/docs/components/filter-bar', { width: 390 })
    const scroller = page.locator('[data-slot=table-container]').first()
    assert.equal(await scroller.getAttribute('tabindex'), '0')
    await scroller.focus()
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(() => document.activeElement.scrollLeft > 0)
  },

  'the sidebar works with the keyboard': async () => {
    const page = await open('/docs/components/sorting')
    const sidebar = page.getByRole('navigation', { name: 'Docs' })
    const current = sidebar.locator('[aria-current=page]')
    assert.equal(await current.textContent(), 'Sorting')
    await current.focus()
    await page.keyboard.press('Tab')
    assert.equal(await focused(page), 'Search')
    await page.keyboard.press('Enter')
    await page.waitForURL('**/docs/components/search')
    await page.getByRole('heading', { level: 1, name: 'Search' }).waitFor()
    assert.equal(await current.textContent(), 'Search')
  },

  'the sidebar opens and closes on a phone': async () => {
    const page = await open('/docs/components/sorting', { width: 390, hasTouch: true })
    const sidebar = page.getByRole('navigation', { name: 'Docs' })
    const button = page.getByRole('button', { name: /sidebar/i })
    assert.equal(await sidebar.isVisible(), false)
    await button.tap()
    await sidebar.waitFor()
    await page.addScriptTag({ path: axePath })
    const { violations } = await page.evaluate(() => window.axe.run())
    assert.deepEqual(
      violations.map(({ id, nodes }) => `${id} ${nodes.map((node) => node.target)}`),
      [],
    )
    if (args.screenshots) {
      await page.screenshot({ path: path.join(args.screenshots, 'sidebar-390.png') })
    }
    await sidebar.getByRole('link', { name: 'Speed' }).tap()
    await page.getByRole('heading', { level: 1, name: 'Speed' }).waitFor()
    await sidebar.waitFor({ state: 'hidden' })
    // With the keyboard too, and Escape gives the focus back.
    await button.focus()
    await page.keyboard.press('Enter')
    await sidebar.waitFor()
    await page.keyboard.press('Escape')
    await sidebar.waitFor({ state: 'hidden' })
    assert.ok(await button.evaluate((element) => element === document.activeElement))
  },

  'the search opens with the keyboard and goes to a page and a heading': async () => {
    for (const address of ['/', '/docs/components/sorting']) {
      const page = await open(address)
      await searchButton(page).waitFor()
      const before = page.requests.length
      await page.keyboard.press('Control+k')
      await searchInput(page).waitFor()
      assert.ok(await isFocused(searchInput(page)), address)
      await page.keyboard.type('column pinning')
      const options = page.getByRole('option')
      await page.locator('[role=dialog] [role=listbox]:not([aria-busy])').waitFor()
      assert.equal(await options.first().textContent(), 'Column pinning')
      assert.equal(await options.first().getAttribute('aria-selected'), 'true')
      const isIndex = (request) => request === '/search.json'
      assert.equal(page.requests.slice(0, before).filter(isIndex).length, 0)
      assert.equal(page.requests.slice(before).filter(isIndex).length, 1)
      await page.keyboard.press('Enter')
      await page.waitForURL('**/docs/components/column-pinning')
      await page.getByRole('heading', { level: 1, name: 'Column pinning' }).waitFor()
      await page.getByRole('dialog').waitFor({ state: 'hidden' })

      await page.keyboard.press('Control+k')
      await searchInput(page).fill('usedatatable')
      await page.getByRole('group', { name: 'DataTable', exact: true }).waitFor()
      await options.filter({ hasText: /^useDataTable$/ }).click()
      await page.waitForURL(`**${DATA_TABLE}#usedatatable`)
      await page.waitForFunction(() => {
        const { top } = document.getElementById('usedatatable').getBoundingClientRect()
        return top >= 0 && top < innerHeight / 2
      })
      assert.equal(page.requests.filter(isIndex).length, 1, 'the index twice')
      assert.deepEqual(page.errors, [])
    }
  },

  'Cmd+K opens the search on a Mac': async () => {
    const page = await open('/docs')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel' })
    })
    await page.reload({ waitUntil: 'networkidle' })
    await page.keyboard.press('Meta+k')
    await searchInput(page).waitFor()
  },

  'Escape closes the search and gives the focus back': async () => {
    const page = await open('/docs/components/sorting')
    await searchButton(page).click()
    await searchInput(page).fill('zzzz')
    await page.getByText('Nothing found for “zzzz”.').waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
    assert.ok(await isFocused(searchButton(page)))
  },

  'the search says when it could not load': async () => {
    const page = await open('/docs')
    await page.route('**/search.json', (route) => route.abort())
    await searchButton(page).click()
    await page.getByText('The search didn’t load.').waitFor()
  },

  'axe finds nothing in the search, on a computer and a phone': async () => {
    const found = []
    for (const dark of [false, true]) {
      for (const width of [1280, 390]) {
        const page = await open('/docs', { width, dark, hasTouch: width === 390 })
        await page.addScriptTag({ path: axePath })
        if (width === 390) await searchButton(page).tap()
        else await searchButton(page).click()
        await searchInput(page).waitFor()
        const message = page.getByRole('dialog').getByRole('status')
        for (const query of ['', 'zzzz', 'column pinning']) {
          await searchInput(page).fill(query)
          if (query === 'column pinning') await page.getByRole('option').first().waitFor()
          else await message.filter({ hasText: query ? 'Nothing' : 'Type' }).waitFor()
          const { violations } = await page.evaluate(() => window.axe.run())
          for (const { id, nodes } of violations) {
            const targets = nodes.map((node) => node.target).join(' | ')
            found.push(`"${query}" at ${width}${dark ? ', dark' : ''}: ${id} ${targets}`)
          }
        }
        assert.equal(await scrollsSideways(page), 0)
        if (args.screenshots) {
          mkdirSync(args.screenshots, { recursive: true })
          const file = `search-${width}${dark ? '-dark' : ''}.png`
          await page.screenshot({ path: path.join(args.screenshots, file) })
        }
      }
    }
    assert.deepEqual(found, [])
  },

  'the table on the home page works': async () => {
    const page = await open('/')
    const table = page.locator('table').first()
    const firstCell = () => table.locator('tbody tr').first().textContent()
    const before = await firstCell()
    await page.getByPlaceholder('Search...').first().fill('zzzz')
    await page.waitForFunction((old) => {
      const row = document.querySelector('table tbody tr')
      return row?.textContent !== old
    }, before)
    await page.getByPlaceholder('Search...').first().fill('')
    await table.getByRole('checkbox').nth(1).click()
    await page.getByText(/^1 of [\d,]+ row/).waitFor()
    assert.deepEqual(page.errors, [])
  },

  'the agent on the home page plays without a request': async () => {
    const page = await open('/')
    const before = page.requests.length
    await page.getByRole('button', { name: /^play/i }).click()
    await page.waitForTimeout(3000)
    assert.deepEqual(page.requests.slice(before), [])
    assert.deepEqual(page.errors, [])
  },

  'Shift adds a column to the sort': async () => {
    const page = await open('/docs/components/sorting')
    const headers = page.locator('table').first().getByRole('columnheader')
    await headers.nth(0).getByRole('button').click()
    await headers.nth(1).getByRole('button').focus()
    await page.keyboard.press('Shift+Enter')
    assert.equal(await headers.nth(0).getAttribute('aria-sort'), 'ascending')
    assert.equal(await headers.nth(1).getAttribute('aria-sort'), 'ascending')
  },

  'Ctrl+Y makes an undone change again': async () => {
    const page = await open('/docs/components/cell-editing')
    const cell = page.getByRole('gridcell').first()
    const old = await cell.textContent()
    await cell.click()
    await page.keyboard.type('Ghent')
    await page.keyboard.press('Enter')
    const has = (text) => page.getByRole('gridcell', { name: text }).first().waitFor()
    await has('Ghent')
    await page.keyboard.press('Control+z')
    await has(old)
    await page.keyboard.press('Control+y')
    await has('Ghent')
  },
}

let failed = 0
try {
  for (const [name, test] of Object.entries(tests)) {
    if (!name.includes(args.only)) continue
    try {
      await test()
      console.log(`✓ ${name}`)
    } catch (error) {
      failed += 1
      console.error(`✗ ${name}\n${error.stack}`)
    }
    await Promise.all(contexts.splice(0).map((context) => context.close()))
  }
} finally {
  await browser.close()
  await close()
}
console.log(failed > 0 ? `\n${failed} failed.` : '\nAll passed.')
process.exitCode = failed > 0 ? 1 : 0
