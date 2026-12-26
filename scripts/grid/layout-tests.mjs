// Row heights, context menus, bulk actions, and cards with a filter drawer.
import assert from 'node:assert/strict'

const PHONE = { viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true }

export function createLayoutTests({ open, settle, checkAxe }) {
  const SCROLLER = '[data-slot=table-container], [role=grid]'
  const row = (page, id) => page.locator(`[data-row-id="${id}"]`)
  const cell = (page, id, column) => row(page, id).locator(`[aria-colindex="${column}"]`)
  const box = (locator) =>
    locator.evaluate((element) => element.getBoundingClientRect().toJSON())
  /** The row and the column that have focus. */
  const focused = (page) =>
    page.evaluate(() => {
      const element = document.activeElement
      const id = element.closest('[data-row-id]')?.dataset.rowId
      return id && `${id} ${element.closest('[aria-colindex]')?.ariaColIndex ?? 'row'}`
    })
  /** Waits until the menu or drawer has stopped moving. */
  const still = (page) =>
    page.evaluate(() =>
      Promise.allSettled(document.getAnimations().map(({ finished }) => finished)),
    )
  const waitForFocus = (page, expected) =>
    page
      .waitForFunction((expected) => {
        const element = document.activeElement
        const id = element.closest('[data-row-id]')?.dataset.rowId
        const column = element.closest('[aria-colindex]')?.ariaColIndex ?? 'row'
        return `${id} ${column}` === expected
      }, expected)
      .catch(async () => assert.equal(await focused(page), expected))
  const chosen = (page) => page.evaluate(() => window.chosen)
  /** Every button, field and menu item in it is big enough for a finger. */
  const checkTouchSizes = async (locator) => {
    const small = await locator.evaluate((root) =>
      [
        ...root.querySelectorAll(
          'button, input:not([type=hidden]), [role=menuitem], [role=combobox]',
        ),
      ]
        .filter((element) => element.checkVisibility())
        .map((element) => [
          element.ariaLabel ?? element.textContent,
          element.getBoundingClientRect(),
        ])
        .filter(([, { width, height }]) => width < 40 || height < 40)
        .map(([name, { width, height }]) => `${name}: ${width} x ${height}`),
    )
    assert.deepEqual(small, [])
  }

  return {
    async 'gives 10,000 virtual rows each height, and stays at the same row'() {
      const page = await open('grid&count=10000', 'layout')
      const heights = { compact: 32, normal: 40, roomy: 52 }
      await page
        .locator(SCROLLER)
        .evaluate((element) => (element.scrollTop = 5000 * 40 + 10))
      await settle(page)
      /** The rows in view, and where the first one starts. */
      const inView = () =>
        page.evaluate((selector) => {
          const top = document
            .querySelector('[data-slot=data-grid-header]')
            .getBoundingClientRect().bottom
          const { bottom } = document.querySelector(selector).getBoundingClientRect()
          const rows = [...document.querySelectorAll('[role=grid] [data-row-id]')]
            .map((element) => ({
              id: element.dataset.rowId,
              box: element.getBoundingClientRect(),
            }))
            .filter(({ box }) => box.bottom > top + 1 && box.top < bottom - 1)
            .sort((a, b) => a.box.top - b.box.top)
          return {
            ids: rows.map(({ id }) => id),
            heights: [...new Set(rows.map(({ box }) => box.height))],
            space: bottom - top,
          }
        }, SCROLLER)
      // The menu stays open, to try the heights.
      await page.getByRole('button', { name: 'Row height' }).click()
      for (const name of ['compact', 'roomy', 'normal', 'roomy', 'compact']) {
        await page.getByRole('menuitemradio', { name: new RegExp(name, 'i') }).click()
        await settle(page)
        const height = heights[name]
        const { ids, heights: found, space } = await inView()
        assert.deepEqual(found, [height], name)
        assert.equal(ids[0], 'T-5000', `the first row at ${name}`)
        assert.ok(
          Math.abs(ids.length - space / height) < 2,
          `${ids.length} rows, ${name}`,
        )
        const total = await page
          .locator('[data-slot=data-grid-body]')
          .evaluate((element) => element.offsetHeight)
        assert.equal(total, 10_000 * height)
        assert.ok((await page.locator('[role=row]').count()) < 60)
      }
      await page.locator(SCROLLER).evaluate((element) => (element.scrollTop = 1e9))
      await settle(page)
      assert.equal((await inView()).ids.at(-1), 'T-9999')
      await page.close()
    },

    async 'gives the rows of a table and a short grid each height'() {
      for (const search of ['', 'grid', 'grid&dir=rtl']) {
        const heights = []
        for (const name of ['compact', 'normal', 'roomy']) {
          const page = await open(`${search}&density=${name}`, 'layout')
          const { height } = await box(row(page, 'T-1'))
          heights.push(height)
          await page.close()
        }
        const [compact, normal, roomy] = heights
        assert.ok(compact < normal && normal < roomy, `${search} ${heights.join()}`)
      }
    },

    async 'opens a context menu from the keyboard, and gives focus back'() {
      for (const search of ['', 'grid', 'dir=rtl', 'grid&dir=rtl', 'grid&count=500']) {
        const page = await open(search, 'layout')
        const isGrid = search.includes('grid')
        const start = isGrid ? cell(page, 'T-1', 4) : row(page, 'T-1')
        const place = isGrid ? 'T-1 4' : 'T-1 row'
        const menu = page.getByRole('menu', { name: 'Actions' })
        for (const key of ['Shift+F10', 'ContextMenu']) {
          await start.focus()
          await page.keyboard.press(key)
          await menu.waitFor()
          await still(page)
          const item = page.getByRole('menuitem', { name: 'Copy T-1' })
          assert.ok(await item.evaluate((element) => element === document.activeElement))
          // It opens at the cell, inside the page.
          const area = await box(menu)
          assert.ok(area.left >= 0 && area.right <= 1280, `${search} ${key}`)
          const near = await box(start)
          assert.ok(area.top - near.bottom < 20 && area.top > near.top, `${area.top}`)
          await page.keyboard.press('Escape')
          await menu.waitFor({ state: 'hidden' })
          await waitForFocus(page, place)
        }
        await page.keyboard.press('Shift+F10')
        await page.keyboard.press('Enter')
        await menu.waitFor({ state: 'hidden' })
        assert.equal(await chosen(page), isGrid ? 'T-1 owner' : 'T-1 undefined')
        await waitForFocus(page, place)
        await page.keyboard.press('ArrowDown')
        if (isGrid) assert.equal(await focused(page), 'T-2 4')

        // The row that had focus is gone after this one.
        await start.focus()
        await page.keyboard.press('Shift+F10')
        await page.keyboard.press('ArrowDown')
        await page.keyboard.press('Enter')
        await row(page, 'T-1').waitFor({ state: 'detached' })
        await settle(page)
        if (isGrid) assert.equal(await focused(page), 'T-2 4', `${search} after a delete`)
        await page.close()
      }
    },

    async 'opens a context menu at the pointer, and nowhere without items'() {
      for (const search of ['', 'grid']) {
        const page = await open(search, 'layout')
        const menu = page.getByRole('menu', { name: 'Actions' })
        await page.evaluate(() => {
          window.prevented = []
          window.addEventListener('contextmenu', (event) =>
            window.prevented.push(event.defaultPrevented),
          )
        })
        const target = await box(cell(page, 'T-2', 3))
        const [x, y] = [target.left + 30, target.top + 10]
        await page.mouse.click(x, y, { button: 'right' })
        await menu.waitFor()
        await still(page)
        const area = await box(menu)
        assert.ok(Math.abs(area.left - x) < 12 && Math.abs(area.top - y) < 12)
        await page.getByRole('menuitem', { name: 'Copy T-2' }).click()
        assert.equal(await chosen(page), 'T-2 status')
        await menu.waitFor({ state: 'hidden' })

        // Another row while the menu is open.
        await page.mouse.click(x, y, { button: 'right' })
        await menu.waitFor()
        await still(page)
        const other = await box(cell(page, 'T-1', 6))
        await page.mouse.click(other.left + 20, other.top + 10, { button: 'right' })
        await page.getByRole('menuitem', { name: 'Copy T-1' }).waitFor()
        await page.keyboard.press('Escape')
        await menu.waitFor({ state: 'hidden' })

        await cell(page, 'T-3', 3).click({ button: 'right' })
        await page.getByText('Owner', { exact: true }).click({ button: 'right' })
        assert.equal(await menu.count(), 0)
        const prevented = await page.evaluate(() => window.prevented)
        assert.deepEqual(prevented.slice(-2), [false, false])
        await page.close()
      }
    },

    async 'keeps selected cells and text when the menu opens'() {
      const page = await open('grid', 'layout')
      const selected = () => page.locator('[role=gridcell][aria-selected=true]').count()
      await cell(page, 'T-1', 3).click()
      await cell(page, 'T-4', 5).click({ modifiers: ['Shift'] })
      const before = await selected()
      assert.ok(before >= 12, `${before} cells`)
      await cell(page, 'T-2', 4).click({ button: 'right' })
      await page.getByRole('menuitem', { name: 'Copy T-2' }).waitFor()
      assert.equal(await selected(), before)
      await page.keyboard.press('Escape')
      await page.getByRole('menu', { name: 'Actions' }).waitFor({ state: 'hidden' })
      assert.equal(await selected(), before)
      await page.close()

      const table = await open('', 'layout')
      const text = await box(cell(table, 'T-2', 2).getByText('Task 2'))
      await table.mouse.dblclick(text.left + 10, text.top + 8)
      const getText = () => table.evaluate(() => String(getSelection()).trim())
      const words = await getText()
      assert.notEqual(words, '')
      await table.mouse.click(text.left + 10, text.top + 8, { button: 'right' })
      await table.getByRole('menuitem', { name: 'Copy T-2' }).waitFor()
      assert.equal(await getText(), words)
      await table.close()
    },

    async 'leaves the menu of the browser in an editor'() {
      const page = await open('grid', 'layout')
      await cell(page, 'T-1', 2).dblclick()
      const input = page.locator('[data-cell-editor] input[type=text]')
      await input.waitFor()
      await input.click({ button: 'right' })
      await settle(page)
      assert.equal(await page.getByRole('menu').count(), 0)
      await page.close()
    },

    async 'shows the bulk actions with selected rows, and gives focus back'() {
      for (const search of ['', 'grid']) {
        const page = await open(search, 'layout')
        const bar = page.getByRole('group', { name: 'Selected rows' })
        assert.equal(await bar.count(), 0)
        const check = (id) => row(page, id).getByRole('checkbox', { name: 'Select row' })
        await check('T-1').click()
        await check('T-2').click()
        assert.match(await bar.textContent(), /2 rows selected/)
        await page.waitForFunction(() =>
          [...document.querySelectorAll('[aria-live]')].some(
            ({ textContent }) => textContent === '2 rows selected',
          ),
        )
        // It is in view, although the table is longer than the page.
        const { bottom, top } = await box(bar)
        assert.ok(top > 0 && bottom <= 800, `${search} at ${top} to ${bottom}`)
        await bar.getByRole('button', { name: 'Clear selection' }).focus()
        await page.keyboard.press('Enter')
        await bar.waitFor({ state: 'detached' })
        await waitForFocus(page, 'T-2 1')
        await page.close()
      }
    },

    async 'shows rows as cards on a phone'() {
      for (const search of ['', 'grid', 'dir=rtl&detail', 'grid&group=status']) {
        const page = await open(search, 'layout', PHONE)
        const list = page.getByRole('list', { name: 'Tasks' })
        await list.waitFor()
        assert.equal(await page.locator('table, [role=grid]').count(), 0)
        const width = await page.evaluate(() => document.documentElement.scrollWidth)
        assert.equal(width, 390, `${search} scrolls sideways`)
        if (search.includes('group')) {
          assert.equal(await list.locator('> li').count(), 3)
          const expand = list.getByRole('button', { name: /^Expand/ }).first()
          await expand.click()
          assert.equal(await list.locator('> li').count(), 13)
        } else {
          assert.equal(await list.locator('> li').count(), 30)
          assert.match(
            await row(page, 'T-1').innerText(),
            /Task 1\s+Open T-1\s+Status\s+Blocked/,
          )
        }
        if (search.includes('detail')) {
          await row(page, 'T-1')
            .getByRole('button', { name: /^Expand/ })
            .click()
          await row(page, 'T-1').getByText('More about it').waitFor()
        }
        await page.close()
      }
    },

    async 'changes between cards and the table with the width'() {
      const page = await open('grid', 'layout')
      assert.equal(await page.getByRole('list').count(), 0)
      await page.setViewportSize({ width: 600, height: 700 })
      await page.getByRole('list', { name: 'Tasks' }).waitFor()
      assert.equal(await page.getByRole('grid').count(), 0)
      await page.setViewportSize({ width: 768, height: 700 })
      await page.getByRole('grid', { name: 'Tasks' }).waitFor()
      assert.equal(await page.getByRole('list').count(), 0)
      await page.close()
    },

    async 'selects a card, and opens its menu with a long press'() {
      const page = await open('', 'layout', PHONE)
      const card = row(page, 'T-1')
      await card.getByRole('checkbox', { name: 'Select row' }).tap()
      const bar = page.getByRole('group', { name: 'Selected rows' })
      await bar.waitFor()
      await checkTouchSizes(bar)
      await card.scrollIntoViewIfNeeded()
      const { left, top } = await box(card)
      const session = await page.context().newCDPSession(page)
      const point = { x: left + 100, y: top + 60 }
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [point],
      })
      await page.waitForTimeout(900)
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
      const menu = page.getByRole('menu', { name: 'Actions' })
      await menu.waitFor()
      await still(page)
      // The end of the press doesn't choose an item or close the menu.
      await page.waitForTimeout(200)
      assert.ok(await menu.isVisible())
      await checkTouchSizes(menu)
      await page.getByRole('menuitem', { name: 'Copy T-1' }).tap()
      assert.equal(await chosen(page), 'T-1 undefined')
      await page.close()
    },

    async 'moves a card with the keyboard and by dragging'() {
      const page = await open('move', 'layout', PHONE)
      const ids = () =>
        page
          .locator('[data-row-id]')
          .evaluateAll((all) => all.slice(0, 4).map(({ dataset }) => dataset.rowId))
      const handle = row(page, 'T-1').getByRole('button', { name: 'Move row' })
      await handle.focus()
      await page.keyboard.press('ArrowDown')
      await settle(page)
      assert.deepEqual(await ids(), ['T-0', 'T-2', 'T-1', 'T-3'])
      const from = await box(handle)
      const to = await box(row(page, 'T-0'))
      await page.mouse.move(from.left + 5, from.top + 5)
      await page.mouse.down()
      await page.mouse.move(from.left + 5, to.top + 10, { steps: 6 })
      await page.mouse.up()
      await settle(page)
      assert.deepEqual(await ids(), ['T-1', 'T-0', 'T-2', 'T-3'])
      await page.close()
    },

    async 'filters in a drawer on a phone'() {
      for (const search of ['', 'grid&dir=rtl']) {
        const page = await open(search, 'layout', PHONE)
        const cards = page.locator('[data-slot=data-table-card-list] > li')
        const button = page.getByRole('button', { name: /^Filters/ })
        await button.tap()
        const drawer = page.getByRole('dialog', { name: 'Filters' })
        await drawer.waitFor()
        await still(page)
        const { left, right, bottom } = await box(drawer)
        assert.ok(
          left >= 0 && right <= 390 && bottom <= 701,
          `${left} ${right} ${bottom}`,
        )
        await checkTouchSizes(drawer)

        await drawer.getByRole('group', { name: 'Status' }).getByRole('combobox').tap()
        await page.getByRole('option', { name: 'Blocked' }).tap()
        await drawer.getByRole('button', { name: 'Show 10 rows' }).waitFor()
        assert.equal(await cards.count(), 10)

        const due = drawer.getByRole('group', { name: 'Due' })
        await due.getByRole('button', { name: 'Next month' }).tap()
        const month = await box(due.getByRole('grid'))
        assert.ok(month.left >= 0 && month.right <= 390, 'the calendar is in the page')

        await drawer.getByRole('button', { name: 'Show 10 rows' }).tap()
        await drawer.waitFor({ state: 'hidden' })
        assert.ok(await button.evaluate((element) => element === document.activeElement))
        assert.match(await button.innerText(), /1/)
        await page.close()
      }
    },

    async 'passes axe with menus, cards, a drawer and bulk actions'() {
      const select = (page) =>
        page.evaluate(() => window.table.setRowSelection({ 'T-1': true, 'T-2': true }))
      for (const search of ['', 'dark', 'grid', 'grid&dark&dir=rtl']) {
        const page = await open(search, 'layout')
        await select(page)
        await settle(page)
        await checkAxe(page, `${search} bulk actions`)
        await cell(page, 'T-1', 3).click({ button: 'right' })
        await page.getByRole('menu', { name: 'Actions' }).waitFor()
        await still(page)
        await checkAxe(page, `${search} context menu`)
        await page.keyboard.press('Escape')
        await page.getByRole('button', { name: 'Row height' }).click()
        await still(page)
        await checkAxe(page, `${search} density`)
        await page.close()

        const phone = await open(`${search}&detail&move`, 'layout', PHONE)
        await select(phone)
        await settle(phone)
        await checkAxe(phone, `${search} cards`)
        await phone.getByRole('button', { name: /^Filters/ }).tap()
        await phone.getByRole('dialog').waitFor()
        await still(phone)
        await checkAxe(phone, `${search} drawer`, ['[data-slot=calendar-grid]'])
        await phone.close()
      }
    },
  }
}
