import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
// Checks in a real browser what jsdom can't: layout, scrolling and accessibility.
// `--screenshots=<folder>` saves pictures. `--tree` prints the accessibility tree.
import { createRequire } from 'node:module'
import path from 'node:path'
import { parseArgs } from 'node:util'

import { createAgentTests } from './agent-tests.mjs'
import { openBrowser } from './browser.mjs'
import { createCellTests } from './cell-tests.mjs'
import { createColumnTests } from './column-tests.mjs'
import { createEditTests } from './edit-tests.mjs'
import { createFilterTests } from './filter-tests.mjs'
import { createGroupTests } from './group-tests.mjs'
import { createLayoutTests } from './layout-tests.mjs'
import { createOrderTests } from './order-tests.mjs'
import { createPivotTests } from './pivot-tests.mjs'
import { createRangeTests } from './range-tests.mjs'
import { createServerTests } from './server-tests.mjs'
import { createViewTests } from './view-tests.mjs'

const { values: args } = parseArgs({
  options: { screenshots: { type: 'string' }, tree: { type: 'boolean' } },
})
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const { browser, url, close } = await openBrowser()

/** Tests that may log errors in the browser, by name, with the reason. */
const mayLogErrors = {}
/** The pages that the current test opened. */
let pages = []

async function open(search = '', name = 'test', options = {}) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    ...options,
  })
  const errors = []
  page.on(
    'console',
    (message) => message.type() === 'error' && errors.push(message.text()),
  )
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.goto(`${url}/${name}.html?${search}`)
  await page
    .locator('[role=gridcell], td, [data-slot=data-table-card-list] li')
    .first()
    .waitFor()
  // Two frames, for the first measurement and the render after it.
  await settle(page)
  pages.push(Object.assign(page, { errors }))
  return page
}

const settle = (page) =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )

const cell = (page, rowId, column) =>
  page.locator(
    `[role=row]:has([role=gridcell]:text-is("${rowId}")) [aria-colindex="${column}"]`,
  )

/** The focused cell, by the order in its row and its column header. */
const focused = (page) =>
  page.evaluate(() => {
    const element = document.activeElement
    const row = element.closest('[role=row]')
    return {
      tag: element.getAttribute('role') ?? element.tagName.toLowerCase(),
      order: row?.querySelector('[aria-colindex="2"]')?.textContent,
      row: Number(row?.ariaRowIndex),
      column: Number(element.closest('[aria-colindex]')?.ariaColIndex),
    }
  })

const box = (locator) =>
  locator.evaluate((element) => element.getBoundingClientRect().toJSON())

/** Whether the focused cell can be seen in full, with nothing in front of it. */
const focusIsVisible = (page) =>
  page.evaluate(() => {
    const cell = document.activeElement
    const box = cell.getBoundingClientRect()
    const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(cell)
    const outline = `${outlineStyle} ${outlineWidth} ${outlineOffset}`
    if (outline !== 'solid 2px -2px') throw new Error(`The focus ring is ${outline}`)
    return [
      [box.left + 2, box.top + 2],
      [box.right - 2, box.bottom - 2],
      [box.left + box.width / 2, box.top + box.height / 2],
    ].every(([x, y]) => cell.contains(document.elementFromPoint(x, y)))
  })

const scroller = (page) => page.locator('[role=grid]')
const near = (a, b, message) =>
  assert.ok(Math.abs(a - b) <= 1.5, `${message}: ${a} and ${b}`)

async function checkAxe(page, label, exclude = []) {
  await page.addScriptTag({ path: axePath })
  const violations = await page.evaluate(async (exclude) => {
    const { violations } = await window.axe.run({ include: [document], exclude })
    return violations.map(
      ({ id, nodes }) =>
        `${id}: ${nodes.map(({ html }) => html.slice(0, 200)).join(' ; ')}`,
    )
  }, exclude)
  assert.deepEqual(violations, [], label)
}

const tests = {
  ...createColumnTests({ open, settle, near, checkAxe }),
  ...createOrderTests({ open, settle, near, checkAxe }),
  ...createFilterTests({ open, settle, checkAxe }),
  ...createGroupTests({ open, settle, near, checkAxe }),
  ...createCellTests({ open, settle, near, checkAxe }),
  ...createEditTests({ open, settle, near, checkAxe }),
  ...createRangeTests({ open, settle, near, checkAxe }),
  ...createPivotTests({ open, settle, checkAxe }),
  ...createServerTests({ open, settle, near, checkAxe }),
  ...createViewTests({ open, settle, checkAxe }),
  ...createLayoutTests({ open, settle, checkAxe }),
  ...createAgentTests({ open, settle, near, checkAxe, args }),

  async 'keeps the header and the pinned columns in place'() {
    for (const search of ['', 'dir=rtl', 'measure']) {
      const page = await open(search)
      const grid = await box(scroller(page))
      const rtl = search === 'dir=rtl'
      const before = await box(page.locator('[role=columnheader]:text-is("Order")'))
      await scroller(page).evaluate((element, rtl) => {
        element.scrollTop = 4000
        element.scrollLeft = rtl ? -300 : 300
      }, rtl)
      await settle(page)
      const after = await box(page.locator('[role=columnheader]:text-is("Order")'))
      near(before.x, after.x, 'pinned header x')
      near(before.y, after.y, 'header y')
      // Every rendered cell lines up with its header.
      const offsets = await page.evaluate(() => {
        const headers = [
          ...document.querySelectorAll('[role=row]:nth-child(2) > [role=columnheader]'),
        ]
        const rows = [
          ...document.querySelectorAll('[data-slot=data-grid-body] > [role=row]'),
        ]
        return rows.flatMap((row) =>
          [...row.children].map((cell, index) =>
            Math.max(
              Math.abs(
                cell.getBoundingClientRect().left -
                  headers[index].getBoundingClientRect().left,
              ),
              Math.abs(
                cell.getBoundingClientRect().right -
                  headers[index].getBoundingClientRect().right,
              ),
            ),
          ),
        )
      })
      assert.ok(offsets.length > 50)
      assert.ok(Math.max(...offsets) < 1, `cells are off by ${Math.max(...offsets)}`)
      // What is on top where a pinned cell, a header and a scrolled cell overlap.
      const actions = await page.evaluate(
        ({ x, y }) =>
          document.elementFromPoint(x, y)?.closest('[aria-colindex]')?.ariaColIndex,
        { x: rtl ? grid.left + 60 : grid.right - 60, y: grid.top + 200 },
      )
      assert.equal(actions, '9')
      const corner = await page.evaluate(
        ({ x, y }) =>
          document.elementFromPoint(x, y)?.closest('[role=columnheader]')?.textContent,
        { x: after.x + after.width / 2, y: after.y + after.height / 2 },
      )
      assert.equal(corner, 'Order')
      const opaque = await cell(page, await firstVisibleOrder(page), 2).evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      )
      assert.doesNotMatch(opaque, /\/ 0|rgba\(.*, 0(\.\d+)?\)|transparent/)
      await page.close()
    }
  },

  async 'is one Tab stop, in and out'() {
    const page = await open()
    // The cell with the Tab stop stays rendered when it scrolls away.
    await scroller(page).evaluate((element) => (element.scrollTop = 100_000))
    await page.waitForTimeout(300)
    await page.getByRole('button', { name: 'After' }).focus()
    await page.keyboard.press('Shift+Tab')
    assert.deepEqual(await focused(page), {
      tag: 'gridcell',
      order: 'ORD-0',
      row: 3,
      column: 1,
    })
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Shift+Tab')
    assert.equal((await focused(page)).tag, 'button')
    await page.keyboard.press('Tab')
    assert.equal((await focused(page)).column, 2)
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'After')
    await page.close()
  },

  async 'shows the focused cell wherever the keys go'() {
    for (const search of ['', 'dir=rtl', 'measure']) {
      const page = await open(search)
      await cell(page, 'ORD-0', 2).focus()
      const forward = search === 'dir=rtl' ? 'ArrowLeft' : 'ArrowRight'
      const back = search === 'dir=rtl' ? 'ArrowRight' : 'ArrowLeft'
      for (const [key, times, row, column] of [
        [forward, 6, 3, 8],
        [back, 5, 3, 3],
        ['ArrowDown', 20, 23, 3],
        ['End', 1, 23, 9],
        ['Home', 1, 23, 1],
        ['Control+End', 1, 10002, 9],
        ['ArrowUp', 15, 9987, 9],
        ['Control+Home', 1, 1, null],
      ]) {
        for (let press = 0; press < times; press++) {
          await page.keyboard.press(key)
          const place = await focused(page)
          assert.ok(
            await focusIsVisible(page),
            `${search} ${key} hides ${JSON.stringify(place)}`,
          )
        }
        const place = await focused(page)
        assert.equal(place.row, row, `${search} ${key}`)
        if (column) assert.equal(place.column, column, `${search} ${key}`)
      }
      await page.close()
    }
  },

  async 'moves by one page, less a row'() {
    const page = await open()
    await cell(page, 'ORD-0', 2).focus()
    await page.keyboard.press('PageDown')
    const { row } = await focused(page)
    // 400 px, minus borders, two header rows and maybe a scrollbar, by 40 px.
    assert.ok(row >= 9 && row <= 11, `landed on row ${row}`)
    await page.keyboard.press('PageUp')
    assert.equal((await focused(page)).row, 3)
    await page.close()
  },

  async 'keeps focus through scrolling, sorting, filtering and removing'() {
    for (const search of ['', 'measure']) {
      const page = await open(search)
      await cell(page, 'ORD-4', 4).focus()
      await scroller(page).evaluate((element) => (element.scrollTop = 200_000))
      await settle(page)
      assert.equal((await focused(page)).order, 'ORD-4')
      await page.keyboard.press('ArrowDown')
      assert.equal((await focused(page)).order, 'ORD-5')
      assert.ok(await focusIsVisible(page), 'arrow key returns to the row')

      await page.evaluate(() =>
        window.grid.table.setSorting([{ id: 'total', desc: true }]),
      )
      await settle(page)
      assert.deepEqual(
        [(await focused(page)).order, (await focused(page)).column],
        ['ORD-5', 4],
        'sort',
      )
      await page.evaluate(() => window.grid.table.setColumnOrder(['city', 'customer']))
      await settle(page)
      assert.equal((await focused(page)).column, 3, 'reorder')
      await page.evaluate(() =>
        window.grid.table.getColumn('status').setFilterValue(['Late']),
      )
      await settle(page)
      assert.equal((await focused(page)).order, 'ORD-5', 'filter')
      await page.evaluate(() => window.grid.remove('ORD-5'))
      await settle(page)
      const next = await focused(page)
      assert.equal(next.tag, 'gridcell', 'removed row')
      assert.notEqual(next.order, 'ORD-5')
      await page.close()
    }
  },

  async 'leaves focus alone when it is outside'() {
    const page = await open()
    await cell(page, 'ORD-1', 2).focus()
    const input = page
      .getByRole('searchbox')
      .or(page.locator('input[type=text], input[type=search]'))
      .first()
    await input.click()
    await page.keyboard.type('Ada', { delay: 30 })
    await page.waitForTimeout(700)
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'INPUT')
    assert.equal(await input.inputValue(), 'Ada')
    await page.close()
  },

  async 'draws rows after a jump, a sort, a filter and a new size'() {
    for (const search of ['', 'measure']) {
      const page = await open(search)
      const filled = async (label) => {
        await settle(page)
        const gaps = await page.evaluate(() => {
          const grid = document.querySelector('[role=grid]')
          const box = grid.getBoundingClientRect()
          const header = grid
            .querySelector('[data-slot=data-grid-header]')
            .getBoundingClientRect()
          const x = box.left + 60
          let empty = 0
          for (let y = header.bottom + 2; y < box.top + grid.clientHeight; y += 5) {
            if (!document.elementFromPoint(x, y)?.closest('[role=row]')) empty++
          }
          return empty
        })
        assert.equal(gaps, 0, `${search} ${label}`)
        const rows = await page.locator('[role=row]').count()
        assert.ok(rows <= 60, `${rows} rows after ${label}`)
      }
      await filled('first render')
      for (const top of [150_000, 399_000, 90_000]) {
        await scroller(page).evaluate((element, top) => (element.scrollTop = top), top)
        await filled(`jump to ${top}`)
      }
      await page.evaluate(() =>
        window.grid.table.setSorting([{ id: 'total', desc: false }]),
      )
      await filled('sort')
      await scroller(page).evaluate((element) => {
        element.parentElement.style.maxHeight = 'none'
        element.parentElement.style.height = '650px'
      })
      await filled('taller')
      await page.evaluate(() =>
        window.grid.table.getColumn('status').setFilterValue(['Late']),
      )
      await filled('filter')
      await page.close()
    }
  },

  async 'measures rows that grow'() {
    const page = await open('measure')
    await scroller(page).evaluate((element) => (element.scrollTop = 100_000))
    await page.waitForTimeout(300)
    const overlaps = await page.evaluate(() => {
      const boxes = [
        ...document.querySelectorAll('[data-slot=data-grid-body] > [role=row]'),
      ]
        // The row with the Tab stop is far away.
        .filter((row) => row.ariaRowIndex !== '3')
        .map((row) => row.getBoundingClientRect())
        .sort((a, b) => a.top - b.top)
      return {
        heights: new Set(boxes.map(({ height }) => height)).size,
        gaps: boxes.slice(1).map((box, index) => box.top - boxes[index].bottom),
      }
    })
    assert.ok(overlaps.heights > 1)
    overlaps.gaps.forEach((gap) => near(gap, 0, 'gap between rows'))
    await page.close()
  },

  async 'keeps the keys of a menu, a filter and a calendar'() {
    const page = await open()
    await cell(page, 'ORD-0', 2).focus()
    await page.keyboard.press('Control+Home')
    // From the group header to the first column under it.
    await page.keyboard.press('ArrowDown')
    assert.deepEqual(
      [(await focused(page)).tag, (await focused(page)).column],
      ['columnheader', 3],
    )
    await page.keyboard.press('F2')
    await page.keyboard.press('Enter')
    await page.getByRole('menu').waitFor()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    assert.equal((await focused(page)).tag, 'menuitem')
    await page.keyboard.press('Escape')
    await page.getByRole('menu').waitFor({ state: 'hidden' })
    assert.equal((await focused(page)).column, 3)
    await page.keyboard.press('Escape')
    assert.equal((await focused(page)).tag, 'columnheader')

    await page.keyboard.press('F2')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    const input = page.locator('[popover] input, dialog input').first()
    await input.waitFor()
    await input.focus()
    await page.keyboard.type('Ada 1', { delay: 20 })
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Home')
    await page.keyboard.type('x')
    assert.equal(await input.inputValue(), 'xAda 1')
    await page.waitForTimeout(600)
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'INPUT')
    await page.close()
  },

  async 'selects rows and presses buttons from the cell'() {
    const page = await open()
    await cell(page, 'ORD-0', 1).focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Space')
    assert.deepEqual(
      await page.evaluate(() => Object.keys(window.grid.table.state.rowSelection)),
      ['ORD-0', 'ORD-1'],
    )
    assert.equal(await page.locator('[role=row][aria-selected=true]').count(), 2)
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    assert.equal((await focused(page)).tag, 'button')
    await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(() => window.pressed), 'ORD-1')
    await page.keyboard.press('Tab')
    assert.equal(
      await page.evaluate(() => document.activeElement.textContent.trim()),
      'Copy',
    )
    await page.keyboard.press('Escape')
    assert.deepEqual(await focused(page), {
      tag: 'gridcell',
      order: 'ORD-1',
      row: 4,
      column: 9,
    })
    await page.close()
  },

  async 'hydrates rows from the server'() {
    const page = await open('server')
    const rows = await page.evaluate(() =>
      Number(document.documentElement.dataset.serverRows),
    )
    assert.ok(rows >= 10 && rows <= 60, `${rows} rows from the server`)
    assert.deepEqual(page.errors, [])
    await page.close()
  },

  async 'announces sorting and row counts'() {
    const page = await open()
    await page.evaluate(() => {
      window.said = []
      new MutationObserver(() => {
        for (const region of document.querySelectorAll('[aria-live]')) {
          const text = region.textContent.trim()
          if (text && window.said.at(-1) !== text) window.said.push(text)
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true })
    })
    await page.evaluate(() =>
      window.grid.table.setSorting([{ id: 'total', desc: false }]),
    )
    await page.waitForTimeout(900)
    await page.evaluate(() =>
      window.grid.table.getColumn('status').setFilterValue(['Late']),
    )
    await page.waitForTimeout(900)
    const said = await page.evaluate(() => window.said)
    assert.ok(
      said.some((text) => text === 'Sorted by Total, ascending'),
      said.join(' | '),
    )
    assert.ok(
      said.some((text) => text === '3,333 rows'),
      said.join(' | '),
    )
    await page.close()
  },

  async 'has no axe violations'() {
    for (const search of ['', 'dark', 'dir=rtl', 'measure']) {
      const page = await open(search)
      const check = (label) => checkAxe(page, `${search} ${label}`)
      await check('first render')
      await scroller(page).evaluate((element) => (element.scrollTop = 20_000))
      await page.evaluate(() => {
        window.grid.table.setSorting([{ id: 'total', desc: true }])
        window.grid.table.setRowSelection({ 'ORD-1': true })
      })
      await settle(page)
      await check('sorted and scrolled')
      await page.evaluate(() =>
        window.grid.table.getColumn('customer').setFilterValue('nobody'),
      )
      await settle(page)
      await check('empty')
      await page.close()
    }
  },
}

async function firstVisibleOrder(page) {
  return page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-slot=data-grid-body] > [role=row]')]
    return rows[Math.floor(rows.length / 2)].querySelector('[aria-colindex="2"]')
      .textContent
  })
}

async function takeScreenshots(folder) {
  mkdirSync(folder, { recursive: true })
  for (const [name, search] of Object.entries({
    light: '',
    dark: 'dark',
    rtl: 'dir=rtl',
    measured: 'measure',
  })) {
    const page = await open(search)
    await page.evaluate(() => {
      window.grid.table.setSorting([{ id: 'total', desc: true }])
      window.grid.table.setRowSelection({ 'ORD-3126': true })
    })
    await settle(page)
    await scroller(page).evaluate((element, rtl) => {
      element.scrollTop = 190
      element.scrollLeft = rtl ? -130 : 130
    }, name === 'rtl')
    await settle(page)
    await page
      .locator('[data-slot=data-grid-body] > [role=row]')
      .nth(8)
      .locator('[aria-colindex="2"]')
      .focus()
    await page.locator('[data-slot=data-grid-body] > [role=row]').nth(6).hover()
    await page.screenshot({ path: path.join(folder, `${name}.png`) })
    await page.close()
  }
  for (const [name, search] of Object.entries({
    'rows-light': '',
    'rows-dark': 'dark',
    'rows-rtl': 'dir=rtl',
    'rows-grid': 'grid',
    'rows-grid-dark': 'grid&dark',
    'rows-grid-rtl': 'grid&dir=rtl',
  })) {
    const page = await open(search, 'rows')
    await page.evaluate(() => {
      window.table.setRowPinning({ top: ['ORD-9'], bottom: ['ORD-5', 'ORD-6'] })
      window.table.setRowSelection({ 'ORD-3': true, 'ORD-6': true })
      document.querySelector('[data-slot=table-container], [role=grid]').scrollTop = 50
    })
    await settle(page)
    const from = await page.getByRole('button', { name: 'Move row' }).nth(3).boundingBox()
    await page.mouse.move(from.x + 12, from.y + 12)
    await page.mouse.down()
    await page.mouse.move(from.x + 12, from.y + 100, { steps: 4 })
    await settle(page)
    await page.screenshot({ path: path.join(folder, `${name}.png`) })
    await page.close()
  }
  for (const [name, search] of Object.entries({
    'groups-light': 'group=region,status',
    'groups-grid': 'grid&group=region,status',
    'groups-grid-dark': 'grid&group=region,status&dark',
    'groups-grid-rtl': 'grid&group=region,status&dir=rtl',
    'tree-light': 'tree',
    'tree-grid-dark': 'grid&tree&dark',
    'tree-grid-rtl': 'grid&tree&dir=rtl',
    'detail-dark': 'detail&dark',
    'detail-grid': 'grid&detail',
    'detail-grid-rtl': 'grid&detail&dir=rtl',
  })) {
    const page = await open(search, 'groups')
    for (const index of [1, 2]) {
      await page
        .getByRole('button', { name: /^Expand row/ })
        .nth(index)
        .click()
    }
    await page.evaluate(() => window.table.setRowSelection({ 'ORD-4': true }))
    await settle(page)
    await page.screenshot({ path: path.join(folder, `${name}.png`) })
    await page.close()
  }
  for (const [name, search] of Object.entries({
    'cells-light': 'merge=4&pin',
    'cells-dark': 'merge=4&pin&dark',
    'cells-rtl': 'merge=4&pin&dir=rtl',
    'cells-table': 'table&merge=4',
    'cells-table-rtl': 'table&merge=4&dark&dir=rtl',
  })) {
    const page = await open(search, 'cells')
    if (!name.startsWith('cells-table')) {
      const cell = (id, column) =>
        page.locator(`[data-row-id="${id}"] > [aria-colindex="${column}"]`)
      await cell('I-1', 3).click()
      await cell('I-5', 5).click({ modifiers: ['Shift'] })
      await cell('I-2', 7).click({ modifiers: ['Control'] })
      await cell('I-4', 8).click({ modifiers: ['Shift'] })
    }
    await page.screenshot({ path: path.join(folder, `${name}.png`) })
    await page.close()
  }
  for (const [name, search] of Object.entries({
    'edit-light': '',
    'edit-dark': 'dark&pin',
    'edit-rtl': 'dir=rtl&merge=3',
    'edit-phone': 'width=390',
  })) {
    const phone = { viewport: { width: 390, height: 700 }, hasTouch: true }
    const page = await open(search, 'edit', name === 'edit-phone' ? phone : {})
    const cell = (id, column) =>
      page.locator(`[data-row-id="${id}"] > [aria-colindex="${column}"]`)
    const save = (part) =>
      page.screenshot({ path: path.join(folder, `${name}${part}.png`) })
    await cell('I-1', 3).dblclick()
    await save('')
    await page.keyboard.press('Control+a')
    await page.keyboard.press('Delete')
    await page.keyboard.press('Enter')
    await settle(page)
    await save('-wrong')
    await page.keyboard.press('Escape')
    await cell('I-1', 5).dblclick()
    await page.waitForTimeout(200)
    await save('-list')
    await page.keyboard.press('Escape')
    await cell('I-1', 6).dblclick()
    await page.waitForTimeout(200)
    await save('-calendar')
    await page.close()
  }
  for (const [name, search] of Object.entries({
    'ranges-light': '',
    'ranges-dark': 'dark&pin',
    'ranges-rtl': 'dir=rtl',
    'ranges-phone': '',
  })) {
    const phone = { viewport: { width: 390, height: 700 }, hasTouch: true }
    const page = await open(
      `collect&${search}`,
      'ranges',
      name === 'ranges-phone' ? phone : {},
    )
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    const cell = (id, column) =>
      page.locator(`[data-row-id="${id}"] > [aria-colindex="${column}"]`)
    await cell('I-2', 3).click()
    await page.evaluate(() => navigator.clipboard.writeText('New\t7\nNewer\tmany'))
    await page.keyboard.press('Control+v')
    await cell('I-4', 3).click()
    await cell('I-6', 4).click({ modifiers: ['Shift'] })
    await cell('I-3', 4).hover()
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(folder, `${name}.png`) })
    await page.getByRole('button', { name: 'Edit cells' }).click()
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(folder, `${name}-bulk.png`) })
    await page.close()
  }
  for (const [name, search] of Object.entries({
    'filters-light': 'filtered',
    'filters-dark': 'grid&filtered&dark',
    'filters-rtl': 'filtered&dir=rtl',
  })) {
    const page = await open(search, 'filters')
    await page.getByRole('button', { name: /^City .*Lisbon/ }).click()
    await page.waitForTimeout(200)
    await page.screenshot({ path: path.join(folder, `${name}.png`) })
    await page.close()
  }
  for (const [name, search] of Object.entries({
    'columns-light': 'sticky=table&width=700px',
    'columns-dark': 'sticky=table&width=700px&dark',
    'columns-rtl': 'sticky=table&width=700px&dir=rtl',
    'columns-grid': 'grid&width=700px',
  })) {
    const page = await open(search, 'columns')
    await page.evaluate(() => window.table.setRowSelection({ 'ORD-4': true }))
    await page.evaluate((rtl) => {
      const scroller = document.querySelector('[data-slot=table-container], [role=grid]')
      scroller.scrollTop = 95
      scroller.scrollLeft = rtl ? -60 : 60
    }, name === 'columns-rtl')
    await page.getByText('ORD-6', { exact: true }).hover()
    await page.getByRole('separator', { name: 'Resize city' }).focus()
    await page.screenshot({ path: path.join(folder, `${name}.png`) })
    await page.close()
  }
  for (const [name, search] of Object.entries({
    'layout-light': '',
    'layout-dark': 'grid&dark&density=compact',
    'layout-rtl': 'grid&dir=rtl&density=roomy',
    'layout-phone': 'detail&move',
    'layout-phone-dark': 'detail&dark',
    'layout-phone-rtl': 'detail&move&dir=rtl',
  })) {
    const isPhone = name.includes('phone')
    const phone = {
      viewport: { width: 390, height: 700 },
      hasTouch: true,
      isMobile: true,
    }
    const page = await open(search, 'layout', isPhone ? phone : {})
    await page.evaluate(() => window.table.setRowSelection({ 'T-1': true, 'T-2': true }))
    if (!isPhone) {
      await page
        .locator('[data-row-id="T-2"] [aria-colindex="3"]')
        .click({ button: 'right' })
    }
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(folder, `${name}.png`) })
    if (isPhone) {
      await page.getByRole('button', { name: /^Filters/ }).tap()
      await page.waitForTimeout(600)
      await page.screenshot({ path: path.join(folder, `${name}-filters.png`) })
    }
    await page.close()
  }
  for (const [name, search] of Object.entries({
    'views-light': '',
    'views-dark': 'grid&dark',
    'views-rtl': 'dir=rtl',
    'views-phone': '',
  })) {
    const phone = { viewport: { width: 390, height: 700 }, hasTouch: true }
    const page = await open(search, 'views', name === 'views-phone' ? phone : {})
    const save = (part) =>
      page.screenshot({ path: path.join(folder, `${name}${part}.png`) })
    await page.evaluate(() => window.table.setSorting([{ id: 'amount', desc: true }]))
    await page.getByRole('button', { name: 'Views' }).click()
    await page.getByRole('textbox', { name: 'Name' }).fill('Largest first')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(200)
    await save('')
    await page.keyboard.press('Escape')
    await page.evaluate(() => {
      window.table.setRowSelection({ 'O-94': true, 'O-93': true })
      window.table.setColumnFilters([{ id: 'region', value: ['North', 'West'] }])
    })
    await page.getByRole('button', { name: 'Export' }).click()
    await page.waitForTimeout(200)
    await save('-export')
    await page.close()
  }
}

async function printTree() {
  const page = await open()
  await page.evaluate(() => {
    window.grid.table.setSorting([{ id: 'customer', desc: false }])
    window.grid.table.setRowSelection({ 'ORD-0': true })
  })
  await settle(page)
  const client = await page.context().newCDPSession(page)
  const { nodes } = await client.send('Accessibility.getFullAXTree')
  const byId = new Map(nodes.map((node) => [node.nodeId, node]))
  const lines = []
  const print = (node, depth) => {
    const skip = node.ignored || ['InlineTextBox', 'none'].includes(node.role?.value)
    if (!skip) {
      const properties = (node.properties ?? [])
        .map(({ name, value }) => `${name}=${value.value ?? ''}`)
        .join(' ')
      lines.push(
        `${'  '.repeat(depth)}${node.role.value} "${node.name?.value ?? ''}" ${properties}`,
      )
    }
    node.childIds?.forEach(
      (id) => byId.has(id) && print(byId.get(id), depth + (skip ? 0 : 1)),
    )
  }
  print(
    nodes.find((node) => node.role?.value === 'grid'),
    0,
  )
  console.log(lines.slice(0, 90).join('\n'))
  // Chromium leaves positions and the sort order out of the tree above.
  const attributes = await page.evaluate(() =>
    [
      '[role=grid]',
      '[role=columnheader][aria-sort]',
      '[role=row][aria-rowindex="3"]',
      '[role=gridcell][tabindex="0"]',
    ].map((selector) => {
      const element = document.querySelector(selector)
      return [...element.attributes]
        .filter(({ name }) => /^(role|aria-|tabindex)/.test(name))
        .map(({ name, value }) => `${name}="${value}"`)
        .join(' ')
    }),
  )
  console.log(`\n${attributes.join('\n')}\n`)
  await page.close()
}

let failed = 0
try {
  if (args.tree) await printTree()
  if (args.screenshots) await takeScreenshots(args.screenshots)
  for (const [name, test] of Object.entries(tests)) {
    pages = []
    try {
      await test()
      if (!(name in mayLogErrors)) {
        const errors = pages.flatMap(({ errors }) => errors)
        assert.deepEqual(errors, [], 'errors in the browser')
      }
      console.log(`✓ ${name}`)
    } catch (error) {
      failed++
      console.log(`✗ ${name}\n  ${error.message.replaceAll('\n', '\n  ')}`)
    }
  }
} finally {
  await close()
}
process.exitCode = failed > 0 ? 1 : 0
