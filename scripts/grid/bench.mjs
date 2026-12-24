// Measures the grid against the targets it was built to. Run `pnpm bench:grid`.
// `--rows=100000` changes the number of rows, `--runs=3` the number of runs.
import os from 'node:os'
import { parseArgs } from 'node:util'

import { openBrowser } from './browser.mjs'

const { values: args } = parseArgs({
  options: {
    rows: { type: 'string', default: '10000' },
    runs: { type: 'string', default: '5' },
    measure: { type: 'boolean', default: false },
  },
})
const runs = Number(args.runs)
const VIEWPORT = { width: 1280, height: 800 }

const TARGETS = [
  ['frameP95', 'Frame time while scrolling, p95 (ms)', 20, 34],
  ['longTasks', 'Long tasks > 50 ms while scrolling', 0, null],
  ['mount', 'First render of the grid (ms)', 200, null],
  ['keyP95', 'Arrow key to focus painted, p95 (ms)', 50, 200],
  ['sort', 'Sort all rows, click to painted (ms)', 200, null],
  ['edit', 'Edit one cell, change to painted (ms)', 50, 200],
  ['editCells', 'Cells redrawn by a one-cell edit', 1, 1],
  ['rows', 'Rows in the DOM, most seen', 60, 60],
]
const EXTRA = [
  ['frameP50', 'Frame time while scrolling, median (ms)'],
  ['frameMax', 'Slowest frame while scrolling (ms)'],
  ['calmP95', 'Frame time at 1,200 px/s, p95 (ms)'],
  ['fastP95', 'Frame time at 20,000 px/s, p95 (ms)'],
  ['fastBlank', 'Blank frames at 20,000 px/s (%)'],
  ['blank', 'Blank frames at 3,600 px/s (%)'],
  ['sidewaysP95', 'Frame time scrolling sideways, p95 (ms)'],
  ['jump', 'Scrollbar jump to painted, median (ms)'],
  ['jumpMax', 'Scrollbar jump to painted, slowest (ms)'],
  ['jumpBlank', 'Scrollbar jumps painted blank (%)'],
  ['keyP50', 'Arrow key to focus painted, median (ms)'],
  ['sortScrolled', 'Sort while scrolled halfway (ms)'],
  ['editCustom', 'Cells redrawn by editing a cell with a renderer'],
  ['editDefault', 'The same, without `valueCell` on the renderers'],
]

const sorted = (list) => [...list].sort((a, b) => a - b)
const quantile = (list, share) =>
  list.length === 0
    ? 0
    : sorted(list)[Math.min(list.length - 1, Math.ceil(list.length * share) - 1)]
const median = (list) => quantile(list, 0.5)
const share = (count, total) => (total ? (count / total) * 100 : 0)

const { browser, url, close } = await openBrowser()

async function openPage(query, rate) {
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 })
  page.on('pageerror', (error) => {
    throw error
  })
  const search = new URLSearchParams({ rows: args.rows, ...query })
  if (args.measure) search.set('measure', '')
  await page.goto(`${url}/bench.html?${search}`, { waitUntil: 'networkidle' })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
  const mount = await page.evaluate(() => window.bench.mount())
  await page.waitForTimeout(300)
  return { page, cdp, mount }
}

/** Scrolls as a mouse wheel does, and returns what the page recorded. */
async function scroll(
  { page, cdp },
  { distance, speed, sideways = false, check = false },
) {
  await page.evaluate((check) => window.bench.startRecording(check), check)
  await cdp.send('Input.synthesizeScrollGesture', {
    x: 600,
    y: 400,
    [sideways ? 'xDistance' : 'yDistance']: -distance,
    speed,
    gestureSourceType: 'mouse',
  })
  const result = await page.evaluate(() => window.bench.stopRecording())
  await page.waitForTimeout(200)
  return result
}

async function press(page, key) {
  await page.evaluate(() => window.bench.listen('keydown'))
  await page.keyboard.press(key)
  return page.evaluate(() => window.bench.timed())
}

async function sort(page) {
  await page.evaluate(() => window.bench.listen('click'))
  await page.getByRole('button', { name: 'Price' }).click()
  const { time } = await page.evaluate(() => window.bench.timed())
  await page.waitForTimeout(300)
  return time
}

async function measureGrid(rate) {
  const opened = await openPage({}, rate)
  const { page, mount } = opened
  const result = { mount }

  const slow = await scroll(opened, { distance: 10_800, speed: 3600 })
  result.frameP50 = median(slow.frames)
  result.frameP95 = quantile(slow.frames, 0.95)
  result.frameMax = Math.max(...slow.frames)
  result.longTasks = slow.longTasks.length

  const calm = await scroll(opened, { distance: 3600, speed: 1200 })
  result.calmP95 = quantile(calm.frames, 0.95)
  const fast = await scroll(opened, { distance: 60_000, speed: 20_000 })
  result.fastP95 = quantile(fast.frames, 0.95)
  const sideways = { distance: 1200, speed: 1200, sideways: true }
  result.sidewaysP95 = quantile((await scroll(opened, sideways)).frames, 0.95)

  const slowCheck = await scroll(opened, { distance: 10_800, speed: 3600, check: true })
  result.blank = share(slowCheck.blankFrames, slowCheck.frames.length)
  const fastCheck = await scroll(opened, { distance: 60_000, speed: 20_000, check: true })
  result.fastBlank = share(fastCheck.blankFrames, fastCheck.frames.length)
  result.rows = Math.max(slowCheck.maxRows, fastCheck.maxRows)

  const jumps = []
  for (let index = 1; index <= 20; index++) {
    const to = ((index * 7) % 20) / 20
    jumps.push(await page.evaluate((to) => window.bench.jump(to), to))
    await page.waitForTimeout(50)
  }
  result.jump = median(jumps.map(({ time }) => time))
  result.jumpMax = Math.max(...jumps.map(({ time }) => time))
  result.jumpBlank = share(
    jumps.filter(({ blank }) => blank > 0.001).length,
    jumps.length,
  )

  await page.evaluate(() => window.bench.jump(0))
  await page.locator('[role=gridcell]').nth(2).click()
  const keys = []
  for (let index = 0; index < 60; index++) {
    // Down past the bottom edge, then across all columns.
    const key = index < 45 ? 'ArrowDown' : 'ArrowRight'
    const before = await page.evaluate(() => window.bench.active())
    const { time, active } = await press(page, key)
    if (active === before) throw new Error(`${key} did not move the focus`)
    keys.push(time)
  }
  result.keyP50 = median(keys)
  result.keyP95 = quantile(keys, 0.95)
  result.rows = Math.max(result.rows, await page.evaluate(() => window.bench.rows()))

  await page.evaluate(() => window.bench.jump(0))
  const edits = []
  for (let index = 2; index < 12; index++) {
    edits.push(await page.evaluate((index) => window.bench.edit(index, 'field2'), index))
    await page.waitForTimeout(30)
  }
  result.edit = median(edits.map(({ time }) => time))
  result.editCells = Math.max(...edits.map(({ cellRenders }) => cellRenders))
  result.editCustom = await page.evaluate(
    async () => (await window.bench.edit(3, 'price')).cellRenders,
  )

  result.sort = median([await sort(page), await sort(page)])
  await page.evaluate(() => window.bench.jump(0.5))
  result.sortScrolled = await sort(page)
  await page.close()

  const plain = await openPage({ redraw: 'row' }, rate)
  result.editDefault = await plain.page.evaluate(
    async () => (await window.bench.edit(3, 'field2')).cellRenders,
  )
  await plain.page.close()
  return result
}

async function measureBaseline(rate) {
  const empty = await openPage({ page: 'empty' }, rate)
  await empty.page.evaluate(() => window.bench.startRecording(false))
  await empty.page.waitForTimeout(2000)
  const idle = await empty.page.evaluate(() => window.bench.stopRecording())
  await empty.page.close()

  const plain = await openPage({ page: 'plain' }, rate)
  const slow = await scroll(plain, { distance: 10_800, speed: 3600 })
  await plain.page.close()
  return {
    empty: quantile(idle.frames, 0.95),
    plain: quantile(slow.frames, 0.95),
    plainMax: Math.max(...slow.frames),
  }
}

const format = (value) =>
  value === null || value === undefined ? '-' : String(Math.round(value * 10) / 10)

try {
  console.log(
    `${os.cpus().length} cores (${os.cpus()[0].model}), ${Math.round(os.totalmem() / 2 ** 30)} GB, ` +
      `Node ${process.version}, Chromium ${browser.version()} headless`,
  )
  console.log(
    `${args.rows} rows, 20 columns, median of ${runs} runs${args.measure ? ', measured rows' : ''}\n`,
  )

  const speeds = []
  for (const rate of [1, 4]) {
    const results = []
    const baselines = []
    for (let run = 0; run < runs; run++) {
      baselines.push(await measureBaseline(rate))
      results.push(await measureGrid(rate))
    }
    const summarise = (list, key) => {
      const values = list.map((result) => result[key])
      return {
        value: median(values),
        low: Math.min(...values),
        high: Math.max(...values),
      }
    }
    speeds.push({
      grid: (key) => summarise(results, key),
      baseline: (key) => summarise(baselines, key),
    })
  }

  const range = ({ value, low, high }) =>
    low === high ? format(value) : `${format(value)} (${format(low)}-${format(high)})`
  const judge = (result, target) =>
    target === null
      ? range(result)
      : `${range(result)} ${result.value <= target ? 'pass' : 'MISS'}`

  let missed = 0
  console.log('| Measure | Target | Result | Target, CPU 4x slower | Result |')
  console.log('|---|---|---|---|---|')
  for (const [key, label, target, slowTarget] of TARGETS) {
    const [fast, slow] = speeds.map(({ grid }) => grid(key))
    if (fast.value > target) missed++
    if (slowTarget !== null && slow.value > slowTarget) missed++
    console.log(
      `| ${label} | ${target} | ${judge(fast, target)} | ${slowTarget ?? 'none'} | ${judge(slow, slowTarget)} |`,
    )
  }

  console.log('\n| Also measured | Result | CPU 4x slower |')
  console.log('|---|---|---|')
  for (const [key, label] of EXTRA) {
    console.log(
      `| ${label} | ${speeds.map(({ grid }) => range(grid(key))).join(' | ')} |`,
    )
  }
  for (const [key, label] of [
    ['empty', 'This machine: frame time of an empty page, p95 (ms)'],
    ['plain', 'This machine: frame time scrolling plain HTML, p95 (ms)'],
    ['plainMax', 'This machine: slowest frame scrolling plain HTML (ms)'],
  ]) {
    console.log(
      `| ${label} | ${speeds.map(({ baseline }) => range(baseline(key))).join(' | ')} |`,
    )
  }

  console.log(missed ? `\n${missed} missed.` : '\nAll targets met.')
  process.exitCode = missed ? 1 : 0
} finally {
  await close()
}
