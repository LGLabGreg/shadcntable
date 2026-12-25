// Selecting, copying and merging cells.
import assert from 'node:assert/strict'

export function createCellTests({ open: openPage, settle, near, checkAxe }) {
  const open = async (search = '', options) => openPage(search, 'cells', options)
  const cell = (page, id, column) =>
    page.locator(`[data-row-id="${id}"] > [aria-colindex="${column}"]`)
  const point = async (locator, x = 0.5, y = 0.5) => {
    const box = await locator.evaluate((element) =>
      element.getBoundingClientRect().toJSON(),
    )
    return { x: box.x + box.width * x, y: box.y + box.height * y }
  }
  const ranges = (page) =>
    page.evaluate(() =>
      window.table.store
        .get()
        .cellSelection.map(
          (range) =>
            `${range.operation === 'exclude' ? '-' : ''}${range.anchorRowId}/${range.anchorColumnId}:${range.focusRowId}/${range.focusColumnId}`,
        ),
    )
  const active = (page) =>
    page.evaluate(() => {
      const element = document.activeElement
      return `${element.closest('[data-row-id]')?.dataset.rowId}/${element.ariaColIndex}`
    })
  const press = async (page, ...keys) => {
    for (const key of keys) await page.keyboard.press(key)
    await settle(page)
  }
  async function drag(page, from, to, { release = true } = {}) {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 6 })
    await settle(page)
    if (release) await page.mouse.up()
    await settle(page)
  }
  /** Copies with the keyboard, and reads what is on the clipboard. */
  async function copy(page) {
    await page.keyboard.press('Control+c')
    return page.evaluate(async () => {
      const [item] = await navigator.clipboard.read()
      const read = async (type) =>
        item.types.includes(type) ? (await item.getType(type)).text() : undefined
      return { text: await read('text/plain'), html: await read('text/html') }
    })
  }
  const withClipboard = async (search) => {
    const page = await open(search)
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    return page
  }
  const heard = (page) =>
    page.evaluate(() =>
      [...document.querySelectorAll('[aria-live]')].map((el) => el.textContent).join('|'),
    )

  // The columns: 1 checkbox, 2 region, 3 name, 4 code, 5 amount, 6 due, 7 note,
  // 8 status, 9 actions.
  return {
    async 'selects cells by drag, with Shift and with Control'() {
      for (const direction of ['ltr', 'rtl']) {
        const page = await open(`dir=${direction}`)
        await drag(
          page,
          await point(cell(page, 'I-1', 3)),
          await point(cell(page, 'I-3', 5)),
        )
        assert.deepEqual(await ranges(page), ['I-1/name:I-3/amount'])
        assert.equal(await page.locator('[role=gridcell][aria-selected=true]').count(), 9)
        assert.equal(await page.evaluate(() => window.rowClicks), 0, 'no row click')
        assert.equal(await active(page), 'I-1/3')
        assert.equal(await page.evaluate(() => String(getSelection())), '')

        await cell(page, 'I-5', 6).click({ modifiers: ['Shift'] })
        assert.deepEqual(await ranges(page), ['I-1/name:I-5/due'])
        await cell(page, 'I-7', 3).click({ modifiers: ['Control'] })
        await cell(page, 'I-2', 4).click({ modifiers: ['Control'] })
        assert.deepEqual(await ranges(page), [
          'I-1/name:I-5/due',
          'I-7/name:I-7/name',
          '-I-2/code:I-2/code',
        ])
        assert.equal(await cell(page, 'I-2', 4).getAttribute('aria-selected'), 'false')
        assert.equal(await page.evaluate(() => window.rowClicks), 0)

        await cell(page, 'I-0', 4).click()
        assert.deepEqual(await ranges(page), [])
        assert.equal(await page.evaluate(() => window.rowClicks), 1)
        // The first Control+click adds to the active cell.
        await cell(page, 'I-2', 5).click({ modifiers: ['Control'] })
        assert.deepEqual(await ranges(page), [
          'I-0/code:I-0/code',
          'I-2/amount:I-2/amount',
        ])
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'leaves controls, headers and touch alone'() {
      const page = await open('move')
      const edit = cell(page, 'I-1', 10).getByRole('button')
      await drag(page, await point(edit), await point(cell(page, 'I-3', 5)))
      assert.deepEqual(await ranges(page), [], 'a drag from a button')
      const checkbox = cell(page, 'I-1', 2).getByRole('checkbox')
      await drag(page, await point(checkbox), await point(cell(page, 'I-3', 5)))
      assert.deepEqual(await ranges(page), [], 'a drag from a checkbox')
      const handle = cell(page, 'I-1', 1).getByRole('button')
      await drag(page, await point(handle), await point(cell(page, 'I-4', 5), 0.5, 0.9))
      assert.deepEqual(await ranges(page), [], 'a row that moves')
      const resize = page.getByRole('separator', { name: 'Resize Name' })
      const from = await point(resize)
      const before = await cell(page, 'I-5', 4).evaluate((el) => el.offsetWidth)
      await drag(page, from, { x: from.x + 40, y: from.y + 100 })
      near(
        before + 40,
        await cell(page, 'I-5', 4).evaluate((el) => el.offsetWidth),
        'resized',
      )
      assert.deepEqual(await ranges(page), [])
      await page.close()

      const phone = await open('count=100', { hasTouch: true, isMobile: true })
      const client = await phone.context().newCDPSession(phone)
      const start = await point(cell(phone, 'I-6', 3))
      const touch = (type, y) =>
        client.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: start.x, y }],
        })
      await touch('touchStart', start.y)
      for (let step = 1; step <= 10; step++) await touch('touchMove', start.y - step * 15)
      await touch('touchEnd')
      await phone.waitForTimeout(300)
      assert.ok(
        await phone.locator('[role=grid]').evaluate((element) => element.scrollTop > 50),
        'a finger scrolls',
      )
      assert.deepEqual(await ranges(phone), [])
      await phone.close()
    },

    async 'drags past the edge, over 10,000 rows'() {
      const page = await open('count=10000&width=600px')
      await cell(page, 'I-1', 3).click()
      const grid = await page
        .locator('[role=grid]')
        .evaluate((element) => element.getBoundingClientRect().toJSON())
      const from = await point(cell(page, 'I-1', 3))
      await drag(page, from, { x: from.x, y: grid.bottom + 60 }, { release: false })
      await page.waitForTimeout(800)
      const [range] = await ranges(page)
      assert.ok(Number(range.match(/:I-(\d+)/)[1]) > 30, `scrolled down: ${range}`)
      // Then to the side, and no further than the last column that holds a value.
      await page.mouse.move(grid.right + 60, grid.top + 200, { steps: 4 })
      await page.waitForTimeout(800)
      assert.match((await ranges(page))[0], /^I-1\/name:I-\d+\/status$/)
      await page.mouse.up()
      const scrolled = await page
        .locator('[role=grid]')
        .evaluate((element) => element.scrollTop)
      await page.waitForTimeout(200)
      assert.equal(
        await page.locator('[role=grid]').evaluate((element) => element.scrollTop),
        scrolled,
        'stops at the end of the drag',
      )
      assert.deepEqual(page.errors, [])

      // Only the look of a cell changes, never its content.
      const drawn = await page.evaluate(() => window.drawn)
      await press(page, 'Shift+ArrowUp', 'Shift+ArrowLeft', 'Shift+ArrowLeft')
      const first = page.locator('[role=gridcell][aria-selected=true]').first()
      const at = await point(first)
      await drag(page, at, { x: at.x + 150, y: at.y + 60 })
      assert.ok((await ranges(page)).length > 0)
      const added = (await page.evaluate(() => window.drawn)) - drawn
      assert.ok(added <= 30, `${added} cells were drawn again`)
      await page.close()
    },

    async 'drags on past a footer and pinned cells'() {
      const page = await open('count=1000&footer&pin&width=600px')
      const grid = page.locator('[role=grid]')
      const box = await grid.evaluate((element) =>
        element.getBoundingClientRect().toJSON(),
      )
      const from = await point(cell(page, 'I-1', 3))
      const lastRow = async () => Number((await ranges(page))[0].match(/:I-(\d+)/)[1])
      const seenRow = () =>
        page.evaluate(() => {
          const footer = document.querySelector('[data-footer]').getBoundingClientRect()
          const hit = document.elementFromPoint(footer.x + 200, footer.y - 5)
          return Number(hit.closest('[data-row-id]').dataset.rowId.slice(2))
        })
      const footer = await point(page.locator('[data-footer] > [aria-colindex="3"]'))
      for (const [y, label] of [
        [box.bottom + 60, 'past the edge'],
        [footer.y, 'over the footer'],
      ]) {
        await grid.evaluate((element) => (element.scrollTop = 0))
        await settle(page)
        await drag(page, from, { x: from.x, y }, { release: false })
        await page.waitForTimeout(800)
        const [last, seen] = [await lastRow(), await seenRow()]
        assert.ok(last > 20, `${label}: the range ends at row ${last}`)
        assert.ok(seen - last <= 3, `${label}: ends at row ${last}, not ${seen}`)
        await page.mouse.up()
      }

      // Sideways over the pinned columns: a value is selected, a checkbox is not.
      await grid.evaluate((element) => Object.assign(element, { scrollTop: 0 }))
      await settle(page)
      await cell(page, 'I-1', 3).click()
      const region = await point(cell(page, 'I-3', 2))
      await drag(page, from, region, { release: false })
      assert.deepEqual(await ranges(page), ['I-1/name:I-3/region'])
      const checkbox = await point(cell(page, 'I-4', 1))
      await page.mouse.move(checkbox.x, checkbox.y, { steps: 3 })
      await settle(page)
      assert.deepEqual(await ranges(page), ['I-1/name:I-4/name'])
      await page.mouse.up()

      // A pinned row can be selected too.
      await page.evaluate(() =>
        window.table.setRowPinning({ top: [], bottom: ['I-500'] }),
      )
      await settle(page)
      await drag(page, from, await point(cell(page, 'I-500', 4)), { release: false })
      assert.deepEqual(await ranges(page), ['I-1/name:I-500/code'])
      await page.mouse.up()
      assert.deepEqual(page.errors, [])
      await page.close()
    },

    async 'selects cells with the keyboard'() {
      for (const direction of ['ltr', 'rtl']) {
        const page = await open(`count=10000&detail&dir=${direction}`)
        // With a column of buttons for the panels, the first value is in column 3.
        const [forward, back] =
          direction === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft']
        await cell(page, 'I-2', 2).getByRole('button').click()
        await cell(page, 'I-1', 4).focus()
        await press(page, `Shift+${forward}`, 'Shift+ArrowDown', 'Shift+ArrowDown')
        // The open panel between the rows is passed over.
        assert.deepEqual(await ranges(page), ['I-1/name:I-3/code'])
        assert.equal(await active(page), 'I-3/5')
        await page.waitForTimeout(500)
        assert.match(await heard(page), /6 cells selected/)

        await press(page, `Control+Shift+${forward}`)
        assert.deepEqual(await ranges(page), ['I-1/name:I-3/status'])
        await press(page, 'Shift+Home')
        assert.deepEqual(await ranges(page), ['I-1/name:I-3/region'])
        await press(page, 'Shift+End', `Shift+${back}`)
        assert.deepEqual(await ranges(page), ['I-1/name:I-3/note'])
        await press(page, 'Control+Shift+ArrowDown')
        await page.waitForTimeout(300)
        assert.deepEqual(await ranges(page), ['I-1/name:I-9999/note'])
        assert.equal(await active(page), 'I-9999/8', 'scrolled into view')
        await press(page, 'Control+Shift+Home')
        await page.waitForTimeout(300)
        assert.deepEqual(await ranges(page), ['I-1/name:I-0/region'])
        assert.equal(await active(page), 'I-0/3')

        await press(page, 'Escape')
        assert.deepEqual(await ranges(page), [])
        assert.equal(await active(page), 'I-0/3')
        await press(page, 'ArrowDown', 'Shift+Space')
        assert.deepEqual(await ranges(page), ['I-1/region:I-1/status'])
        await press(page, 'Control+Space')
        assert.deepEqual(await ranges(page), ['I-0/region:I-9999/region'])
        await press(page, 'Control+a')
        await page.waitForFunction(() =>
          [...document.querySelectorAll('[aria-live]')].some((element) =>
            element.textContent.includes('70,000 cells selected'),
          ),
        )
        await press(page, 'ArrowDown')
        assert.deepEqual(await ranges(page), [])
        assert.equal(await active(page), 'I-2/3')
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'copies text and a table'() {
      const page = await withClipboard('')
      await cell(page, 'I-0', 1).focus()
      await press(page, 'ArrowRight', 'Shift+End', 'Shift+ArrowDown', 'Shift+ArrowDown')
      const { text, html } = await copy(page)
      assert.equal(
        text,
        [
          'Region 0\tItem 0\t007\t-5\t2026-01-01\t"one\ttab"\tStill open',
          'Region 1\tItem 1\t008\t10.5\t2026-01-02\t"two\nlines"\tDone',
          'Region 2\tItem 2\t009\t-7\t2026-01-03\t"say ""hi"""\tStill open',
        ].join('\n'),
      )
      const parsed = await page.evaluate((html) => {
        const { rows } = new DOMParser()
          .parseFromString(html, 'text/html')
          .querySelector('table')
        return [...rows].map((row) =>
          [...row.cells].map((cell) => cell.innerHTML.replaceAll(/<br[^>]*>/g, '\n')),
        )
      }, html)
      assert.deepEqual(parsed[0], [
        'Region 0',
        'Item 0',
        '007',
        '-5',
        '2026-01-01',
        'one\ttab',
        'Still open',
      ])
      assert.equal(parsed[1][5], 'two\nlines')
      assert.equal(parsed[2][5], 'say "hi"')
      assert.match(html, /mso-data-placement:\s*same-cell/)
      const kept = await page.evaluate(
        (html) =>
          [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('td')]
            .filter((cell) => cell.getAttribute('style').includes('mso-number-format'))
            .map((cell) => cell.textContent),
        html,
      )
      assert.deepEqual(kept, ['007', '008', '009'])
      await page.waitForTimeout(200)
      assert.match(await heard(page), /21 cells copied/)

      // An empty cell, a formula and HTML stay in their own cells.
      await cell(page, 'I-3', 6).click()
      await cell(page, 'I-5', 7).click({ modifiers: ['Shift'] })
      const special = await copy(page)
      assert.equal(
        special.text,
        '2026-01-04\t\n2026-01-05\t=1+1\n2026-01-06\t<b>&amp;</b>',
      )
      assert.match(special.html, /&lt;b&gt;&amp;amp;&lt;\/b&gt;/)

      // Only the active cell.
      await cell(page, 'I-3', 8).click()
      assert.equal((await copy(page)).text, 'Done')

      // Ranges that line up close ranks. Others leave empty cells.
      await cell(page, 'I-1', 3).click()
      await cell(page, 'I-2', 3).click({ modifiers: ['Shift'] })
      await cell(page, 'I-1', 5).click({ modifiers: ['Control'] })
      await cell(page, 'I-2', 5).click({ modifiers: ['Shift'] })
      assert.equal((await copy(page)).text, 'Item 1\t10.5\nItem 2\t-7')
      await cell(page, 'I-6', 4).click({ modifiers: ['Control'] })
      assert.equal((await copy(page)).text, 'Item 1\t\t10.5\nItem 2\t\t-7\n\t013\t')

      // What the browser copies by itself.
      await page.getByRole('textbox', { name: 'Notes' }).focus()
      await page.keyboard.press('Control+a')
      assert.equal((await copy(page)).text, 'typed text')
      await cell(page, 'I-1', 3).click()
      await page.locator('#text').selectText()
      assert.equal((await copy(page)).text, 'Plain text')

      // A real paste, into a field that takes only text.
      await cell(page, 'I-1', 3).click()
      await page.keyboard.press('Control+c')
      await page.getByRole('textbox', { name: 'Paste here' }).focus()
      await page.keyboard.press('Control+v')
      assert.equal(
        await page.getByRole('textbox', { name: 'Paste here' }).inputValue(),
        'Item 1',
      )
      assert.deepEqual(page.errors, [])
      await page.close()
    },

    async 'keeps the selected cells through a sort and new data'() {
      const page = await open('page=10')
      await cell(page, 'I-1', 3).click()
      await cell(page, 'I-2', 4).click({ modifiers: ['Shift'] })
      await page.evaluate(() => window.rerender())
      await settle(page)
      assert.deepEqual(await ranges(page), ['I-1/name:I-2/code'])
      await page.evaluate(() => window.table.nextPage())
      await settle(page)
      assert.equal(await page.locator('[role=gridcell][aria-selected=true]').count(), 0)
      // Shift goes on from the first cell, on the page before.
      await cell(page, 'I-12', 3).click({ modifiers: ['Shift'] })
      assert.deepEqual(await ranges(page), ['I-1/name:I-12/name'])
      assert.deepEqual(page.errors, [])
      await page.close()
    },

    async 'selects a run of rows with Shift'() {
      for (const search of ['table', '']) {
        const page = await open(search)
        const checkbox = (id) =>
          page.locator(`[data-row-id="${id}"]`).getByRole('checkbox')
        const selected = () =>
          page.evaluate(() => Object.keys(window.table.store.get().rowSelection))
        await checkbox('I-1').click()
        await checkbox('I-4').click({ modifiers: ['Shift'] })
        assert.deepEqual(await selected(), ['I-1', 'I-2', 'I-3', 'I-4'])
        await checkbox('I-6').focus()
        await page.keyboard.press('Shift+Space')
        assert.deepEqual(await selected(), ['I-1', 'I-2', 'I-3', 'I-4', 'I-5', 'I-6'])
        await checkbox('I-3').click({ modifiers: ['Shift'] })
        assert.deepEqual(await selected(), ['I-1', 'I-2'])
        assert.equal(await page.evaluate(() => String(getSelection())), '')
        if (search === '') {
          await cell(page, 'I-7', 1).focus()
          await page.keyboard.press('Space')
          await press(page, 'ArrowDown', 'ArrowDown', 'Shift+Space')
          assert.deepEqual(await selected(), ['I-1', 'I-2', 'I-7', 'I-8', 'I-9'])
          assert.deepEqual(await ranges(page), [])
        }
        await page.close()
      }
    },

    async 'merges cells in both tables'() {
      for (const search of ['table&merge=4', 'merge=4', 'merge=4&dir=rtl&pin']) {
        const page = await open(search)
        const box = (locator) =>
          locator.evaluate((element) => element.getBoundingClientRect().toJSON())
        const merged = await box(cell(page, 'I-4', 2))
        const first = await box(cell(page, 'I-4', 3))
        const last = await box(cell(page, 'I-7', 3))
        near(merged.top, first.top, 'top')
        near(merged.bottom, last.bottom, 'bottom')
        assert.equal(await cell(page, 'I-5', 2).count(), 0)
        // The name of every fifth row covers the code too.
        const wide = await box(cell(page, 'I-4', 3))
        const code = await box(cell(page, 'I-5', 4))
        if (search.includes('rtl')) near(wide.left, code.left, 'left')
        else near(wide.right, code.right, 'right')
        assert.equal(await cell(page, 'I-4', 4).count(), 0)
        // Nothing else moves over.
        near(
          (await box(cell(page, 'I-5', 5))).left,
          (await box(cell(page, 'I-4', 5))).left,
        )
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'moves over, selects and copies merged cells'() {
      const page = await withClipboard('merge=4')
      await cell(page, 'I-5', 3).focus()
      await press(page, 'ArrowLeft')
      assert.equal(await active(page), 'I-4/2')
      // Back to the row it came from.
      await press(page, 'ArrowRight')
      assert.equal(await active(page), 'I-5/3')
      await press(page, 'ArrowLeft', 'ArrowDown')
      assert.equal(await active(page), 'I-8/2')
      await press(page, 'ArrowUp', 'ArrowUp')
      assert.equal(await active(page), 'I-0/2')
      const attributes = await cell(page, 'I-4', 2).evaluate((element) => [
        element.ariaRowSpan,
        element.ariaColSpan,
      ])
      assert.deepEqual(attributes, ['4', null])
      assert.equal(await cell(page, 'I-4', 3).getAttribute('aria-colspan'), '2')

      // A range that touches a merged cell takes all of it.
      await cell(page, 'I-5', 3).focus()
      await press(page, 'Shift+ArrowLeft')
      assert.equal(await cell(page, 'I-7', 3).getAttribute('aria-selected'), 'true')
      const { text } = await copy(page)
      assert.equal(
        text,
        'Region 1\tItem 4\t\n\tItem 5\t012\n\tItem 6\t013\n\tItem 7\t014',
      )
      await press(page, 'Shift+ArrowDown')
      assert.equal(await cell(page, 'I-8', 2).getAttribute('aria-selected'), 'true')
      assert.deepEqual(page.errors, [])
      await page.close()
    },

    async 'shows a merged cell whose first row is out of view'() {
      for (const search of [
        'merge=200&count=10000',
        'merge=200&count=10000&detail&dir=rtl',
      ]) {
        const page = await open(search)
        const column = search.includes('detail') ? 3 : 2
        if (column === 3) {
          // An open panel ends the merged cell, and the next one starts below it.
          await cell(page, 'I-2', 2).getByRole('button').click()
          await settle(page)
          assert.equal(
            await cell(page, 'I-0', 3).getAttribute('aria-rowspan'),
            '3',
            'ends above the panel',
          )
          assert.equal(await cell(page, 'I-3', 3).getAttribute('aria-rowspan'), '197')
        }
        await page.locator('[role=grid]').evaluate((el) => (el.scrollTop = 40 * 300))
        await page.waitForTimeout(300)
        const seen = await page.evaluate(() => {
          const grid = document.querySelector('[role=grid]').getBoundingClientRect()
          const code = [...document.querySelectorAll('[role=columnheader]')].find(
            (header) => header.textContent.includes('Region'),
          )
          const { x, width } = code.getBoundingClientRect()
          const at = (y) =>
            document.elementFromPoint(x + width / 2, y).closest('[role=gridcell]')
          return {
            top: at(grid.top + 60).textContent,
            rows: document.querySelectorAll('[data-slot=data-grid-body] > [role=row]')
              .length,
            same: at(grid.top + 60) === at(grid.bottom - 60),
          }
        })
        assert.equal(seen.top, 'Region 1')
        assert.ok(seen.same)
        assert.ok(seen.rows < 30, `${seen.rows} rows are rendered`)
        // Its text stays in view.
        const text = await page
          .locator('[aria-rowspan="200"] > div')
          .filter({ hasText: /^Region 1$/ })
          .evaluate((element) => {
            const { top } = element.getBoundingClientRect()
            return top - document.querySelector('[role=grid]').getBoundingClientRect().top
          })
        near(text, 41, 'text')
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'passes axe with selected and merged cells'() {
      for (const search of [
        'merge=4',
        'merge=4&dark',
        'merge=4&table',
        'footer&detail',
      ]) {
        const page = await open(search)
        if (!search.includes('table')) {
          await cell(page, 'I-1', 4).focus()
          await press(page, 'Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowRight')
        }
        await checkAxe(page, search)
        await page.close()
      }
    },

    async 'shows the selection in forced colours'() {
      const page = await open('pin', { forcedColors: 'active' })
      await cell(page, 'I-1', 2).focus()
      const before = await cell(page, 'I-2', 3).evaluate((el) => el.offsetHeight)
      await press(page, 'Shift+ArrowRight')
      const style = await cell(page, 'I-1', 2).evaluate((element) => {
        const { borderTopWidth, borderTopStyle } = getComputedStyle(element, '::after')
        return `${borderTopWidth} ${borderTopStyle}`
      })
      assert.equal(style, '1px solid')
      assert.equal(await cell(page, 'I-2', 3).evaluate((el) => el.offsetHeight), before)
      await page.close()
    },
  }
}
