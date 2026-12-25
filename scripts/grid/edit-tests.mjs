// Editing cells: keys, popups, messages and focus.
import assert from 'node:assert/strict'

export function createEditTests({ open: openPage, settle, near, checkAxe }) {
  const open = (search = '', options) => openPage(search, 'edit', options)
  const cell = (page, id, column) =>
    page.locator(`[data-row-id="${id}"] > [aria-colindex="${column}"]`)
  const box = (locator) =>
    locator.evaluate((element) => element.getBoundingClientRect().toJSON())
  const press = async (page, ...keys) => {
    for (const key of keys) await page.keyboard.press(key)
    await settle(page)
  }
  const active = (page) =>
    page.evaluate(() => {
      const element = document.activeElement
      const cell = element.closest('[data-row-id] > [aria-colindex]')
      const place = `${cell?.parentElement.dataset.rowId}/${cell?.ariaColIndex}`
      return element === cell ? place : `${place} ${element.localName}`
    })
  const values = (page) =>
    page.evaluate(() => window.saves.map((changes) => changes.map(({ value }) => value)))
  const message = (page) => page.locator('[data-slot=data-grid-message]')
  const drawn = (page) => page.evaluate(() => window.drawn)

  // The columns: 1 id, 2 group, 3 name, 4 amount, 5 status, 6 due, 7 paid, 8 note.
  return {
    async 'edits a cell in place with the keyboard'() {
      for (const direction of ['ltr', 'rtl']) {
        const page = await open(`dir=${direction}`)
        await cell(page, 'I-1', 3).click()
        const before = await box(cell(page, 'I-1', 3))
        await press(page, 'Enter')
        assert.equal(await active(page), 'I-1/3 input')
        const input = await box(page.locator('[data-cell-editor] input[type=text]'))
        const after = await box(cell(page, 'I-1', 3))
        assert.deepEqual(after, before, 'the cell keeps its size')
        near(input.width, after.width, 'the field fills the width')
        near(input.height, after.height, 'the field fills the height')
        await checkAxe(page, 'open field')
        const count = await drawn(page)
        await page.keyboard.type('!')
        assert.equal(await drawn(page), count, 'typing draws no other cell')
        await press(page, 'Enter')
        assert.equal(await active(page), 'I-2/3')
        // The browser puts the first character in the field.
        await page.keyboard.type('new')
        await press(page, 'Tab')
        assert.equal(await active(page), 'I-2/4')
        assert.deepEqual(await values(page), [['Item 1!'], ['new']])
        // This amount can't change.
        await page.keyboard.type('5')
        assert.equal(await active(page), 'I-2/4')
        await press(page, 'Control+z')
        assert.equal(await cell(page, 'I-2', 3).textContent(), 'Item 2')
        assert.equal(await active(page), 'I-2/3')
        await page.waitForFunction(() =>
          document.body.textContent.includes('Change undone'),
        )
        await press(page, 'Control+Shift+z')
        assert.equal(await cell(page, 'I-2', 3).textContent(), 'new')
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'opens with a double click, and selects text but no cells in a field'() {
      const page = await open()
      await cell(page, 'I-1', 8).dblclick()
      assert.equal(await active(page), 'I-1/8 input')
      const field = await box(page.locator('[data-cell-editor] input[type=text]'))
      await page.mouse.move(field.x + 60, field.y + field.height / 2)
      await page.mouse.down()
      await page.mouse.move(field.x + 4, field.y + field.height + 60, { steps: 5 })
      await page.mouse.up()
      assert.equal(await page.evaluate(() => window.table.getSelectedCellCount()), 0)
      await page.keyboard.type('x')
      await cell(page, 'I-5', 1).click()
      assert.equal((await values(page)).length, 1)
      assert.equal(await active(page), 'I-5/1')
      await page.close()
    },

    async 'opens with a tap on the cell that has focus'() {
      const page = await open('', { hasTouch: true })
      await cell(page, 'I-1', 3).tap()
      assert.equal(await active(page), 'I-1/3')
      await cell(page, 'I-1', 3).tap()
      assert.equal(await active(page), 'I-1/3 input')
      const { height } = await box(page.locator('[data-cell-editor] input[type=text]'))
      assert.ok(height >= 32, `the field is ${height} high`)
      await page.close()
    },

    async 'says why a value is wrong, outside the cell'() {
      for (const search of ['', 'dir=rtl', 'pin&dark']) {
        const page = await open(search)
        await cell(page, 'I-1', 3).click()
        await press(page, 'F2', 'Control+a', 'Delete', 'Enter')
        assert.equal(await active(page), 'I-1/3 input')
        assert.equal(await message(page).textContent(), 'Enter a name for the item.')
        const note = await box(message(page))
        const place = await box(cell(page, 'I-1', 3))
        assert.ok(note.y >= place.bottom - 1, 'the message is below the cell')
        assert.ok(note.right <= 1280 && note.x >= 0)
        const isOnTop = await message(page).evaluate((element) => {
          element.style.pointerEvents = 'auto'
          const { x, y, width, height } = element.getBoundingClientRect()
          const hit = document.elementFromPoint(x + width / 2, y + height / 2)
          element.style.pointerEvents = ''
          return hit === element
        })
        assert.ok(isOnTop, 'nothing covers the message')
        await checkAxe(page, `wrong value ${search}`)
        await page.keyboard.type('A')
        assert.equal(await message(page).count(), 0)
        await press(page, 'Escape')
        assert.equal(await active(page), 'I-1/3')
        assert.deepEqual(await values(page), [])
        await page.close()
      }
    },

    async 'puts the old value back when a save fails'() {
      const page = await open('fail&slow')
      await cell(page, 'I-1', 3).click()
      await page.keyboard.type('lost')
      await press(page, 'Enter')
      assert.equal(await cell(page, 'I-1', 3).textContent(), 'lost')
      await message(page).waitFor()
      assert.match(await cell(page, 'I-1', 3).textContent(), /^Item 1Could not save/)
      await page.waitForFunction(() =>
        document
          .querySelector('[aria-live=assertive]')
          ?.textContent.includes('Could not save'),
      )
      await checkAxe(page, 'failed save')
      await press(page, 'Escape')
      assert.equal(await message(page).count(), 0)
      await page.close()
    },

    async 'opens the list and the calendar in the grid'() {
      for (const search of ['', 'dir=rtl', 'count=500']) {
        const page = await open(search)
        await cell(page, 'I-1', 5).click()
        await press(page, 'Enter')
        await page.getByRole('option', { name: 'Still open' }).waitFor()
        await page.waitForTimeout(150)
        await checkAxe(page, 'open list')
        await press(page, 'ArrowUp', 'Enter')
        assert.equal(await cell(page, 'I-1', 5).textContent(), 'Still open')
        assert.equal(await active(page), 'I-1/5')
        await press(page, 'Enter')
        await page.getByRole('option', { name: 'Done' }).waitFor()
        await press(page, 'Escape')
        assert.equal(await active(page), 'I-1/5')
        assert.equal(await page.locator('[data-cell-editor] [role=combobox]').count(), 0)

        await cell(page, 'I-1', 6).dblclick()
        await page.getByRole('dialog', { name: 'Due' }).waitFor()
        await page.waitForTimeout(150)
        await checkAxe(page, 'open calendar', ['[data-slot=calendar-grid]'])
        await press(page, 'ArrowDown', 'Enter')
        assert.equal(await cell(page, 'I-1', 6).textContent(), '09/01/2026')
        assert.equal(await active(page), 'I-1/6')
        // An empty one.
        await cell(page, 'I-3', 6).click()
        await press(page, 'F2')
        await page.getByRole('dialog', { name: 'Due' }).waitFor()
        await press(page, 'Escape')
        assert.equal(await active(page), 'I-3/6')
        assert.equal((await values(page)).length, 2)
        // Another cell while a list is open.
        await cell(page, 'I-1', 5).dblclick()
        await page.getByRole('option', { name: 'Done' }).waitFor()
        await cell(page, 'I-8', 1).click()
        await settle(page)
        assert.equal(
          await page.locator('[data-cell-editor] button[aria-expanded]').count(),
          0,
        )
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'keeps an option that is wrong, and opens the list again'() {
      const page = await open()
      await cell(page, 'I-1', 5).click()
      await press(page, 'Enter')
      await page.getByRole('option', { name: 'Blocked' }).click()
      await page.waitForTimeout(150)
      assert.equal(await message(page).textContent(), 'Not allowed.')
      assert.equal(await active(page), 'I-1/5 button')
      await checkAxe(page, 'wrong option')
      await press(page, 'Enter')
      await page.getByRole('option', { name: 'Still open' }).click()
      assert.equal(await cell(page, 'I-1', 5).textContent(), 'Still open')
      assert.equal(await message(page).count(), 0)
      assert.equal(await active(page), 'I-1/5')
      await page.close()
    },

    async 'toggles a checkbox with Space, and moves on with the arrows'() {
      const page = await open()
      await cell(page, 'I-1', 7).click({ position: { x: 60, y: 4 } })
      await press(page, 'Space')
      const checkbox = cell(page, 'I-1', 7).getByRole('checkbox', { name: 'Paid' })
      assert.equal(await checkbox.getAttribute('aria-checked'), 'true')
      await press(page, 'ArrowDown')
      assert.equal(await active(page), 'I-2/7')
      // This one can't change.
      await press(page, 'Space')
      assert.equal((await values(page)).length, 1)
      await checkbox.click()
      assert.equal(await checkbox.getAttribute('aria-checked'), 'false')
      await press(page, 'Control+z', 'Control+z')
      assert.equal(await checkbox.getAttribute('aria-checked'), 'false')
      assert.equal((await values(page)).length, 4)
      await page.close()
    },

    async 'keeps what was typed while its cell is out of view'() {
      const page = await open('count=1000')
      await cell(page, 'I-1', 3).click()
      await page.keyboard.type('typed')
      const scrollTo = async (top) => {
        await page.locator('[role=grid]').evaluate((el, y) => (el.scrollTop = y), top)
        await settle(page)
        await settle(page)
      }
      await scrollTo(20000)
      await scrollTo(0)
      assert.equal(await active(page), 'I-1/3 input')
      assert.equal(
        await page.locator('[data-cell-editor] input[type=text]').inputValue(),
        'typed',
      )

      // Also a wrong value in a cell that lost the focus.
      await press(page, 'Control+a', 'Delete', 'Enter')
      await cell(page, 'I-3', 1).click()
      assert.equal(await message(page).count(), 1)
      await scrollTo(20000)
      const far = page.locator('[data-row-id] > [aria-colindex="8"]').nth(8)
      await far.dblclick()
      await settle(page)
      await cell(page, 'I-1', 3).waitFor()
      assert.equal(
        await cell(page, 'I-1', 3).locator('input[type=text]').inputValue(),
        '',
      )
      assert.deepEqual(page.errors, [])
      await page.close()
    },

    async 'scrolls to the cell below after a save'() {
      const page = await open('count=1000')
      await cell(page, 'I-1', 3).click()
      for (let index = 1; index <= 25; index++) {
        await press(page, 'F2', 'Enter')
        assert.equal(await active(page), `I-${index + 1}/3`)
      }
      const grid = await box(page.locator('[role=grid]'))
      const last = await box(cell(page, 'I-26', 3))
      assert.ok(last.y >= grid.y && last.bottom <= grid.bottom, 'the cell is in view')
      await page.close()
    },

    async 'hides a message when its cell scrolls out of view'() {
      const page = await open()
      await cell(page, 'I-1', 3).click()
      await press(page, 'F2', 'Control+a', 'Delete', 'Enter')
      await page.locator('[role=grid]').evaluate((element) => (element.scrollTop = 500))
      await page.waitForFunction(
        () =>
          document.querySelector('[data-slot=data-grid-message]')?.style.visibility ===
          'hidden',
      )
      await page.close()
    },

    async 'edits pinned and merged cells'() {
      const page = await open('merge=3&pin&count=300')
      await cell(page, 'I-4', 3).first().click()
      await page.keyboard.type('pinned')
      await press(page, 'Enter')
      assert.equal(await cell(page, 'I-4', 3).first().textContent(), 'pinned')
      const merged = page.locator('[role=gridcell][aria-rowspan]').first()
      await merged.dblclick()
      const field = await box(merged.locator('input[type=text]'))
      assert.ok(field.height >= 32, `the field is ${field.height} high`)
      await page.keyboard.type('!')
      await press(page, 'Enter')
      assert.ok((await values(page))[1].length > 1, 'every row of the merged cell')
      assert.deepEqual(page.errors, [])
      await page.close()
    },
  }
}
