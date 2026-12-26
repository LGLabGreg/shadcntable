// Editing ranges of cells: the clipboard, the fill handle, bulk edit and saving together.
import assert from 'node:assert/strict'

/** A paste may take this long before the page answers again. */
const PASTE_LIMIT_MS = 1500

export function createRangeTests({ open: openPage, settle, near, checkAxe }) {
  async function open(search = '', options) {
    const page = await openPage(search, 'ranges', options)
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    return page
  }
  const cell = (page, id, column) =>
    page.locator(`[data-row-id="${id}"] > [aria-colindex="${column}"]`)
  const box = (locator) =>
    locator.evaluate((element) => element.getBoundingClientRect().toJSON())
  const press = async (page, ...keys) => {
    for (const key of keys) await page.keyboard.press(key)
    await settle(page)
  }
  const select = async (page, from, to) => {
    await cell(page, ...from).click()
    await cell(page, ...to).click({ modifiers: ['Shift'] })
    await settle(page)
  }
  const paste = async (page, text) => {
    await page.evaluate((text) => navigator.clipboard.writeText(text), text)
    await press(page, 'Control+v')
  }
  const texts = (page, ids, column) =>
    Promise.all(ids.map((id) => cell(page, id, column).innerText()))
  const saves = (page) => page.evaluate(() => window.saves.length)
  const heard = (page, text) =>
    page.waitForFunction(
      (text) =>
        [...document.querySelectorAll('[aria-live]')].some((region) =>
          region.textContent.includes(text),
        ),
      text,
    )
  const statusBar = (page) =>
    page.getByRole('group', { name: 'Selected cells' }).innerText()
  const rows = (...numbers) => numbers.map((number) => `I-${number}`)

  /** Drags the fill handle of the selection that ends in one cell to another one. */
  async function fill(page, from, to, { rtl = false, release = true } = {}) {
    const start = await box(cell(page, ...from))
    const end = await box(cell(page, ...to))
    await page.mouse.move(rtl ? start.left + 4 : start.right - 4, start.bottom - 4)
    await page.mouse.down()
    await page.mouse.move(end.left + end.width / 2, end.top + end.height / 2, {
      steps: 6,
    })
    await settle(page)
    if (!release) return
    await page.mouse.up()
    await settle(page)
  }

  // The columns: 1 id, 2 group, 3 name, 4 amount, 5 extra, 6 status, 7 due, 8 paid.
  return {
    async 'cuts and pastes with the clipboard, and undoes each in one step'() {
      const page = await open()
      await select(page, ['I-1', 4], ['I-2', 5])
      await press(page, 'Control+x')
      assert.deepEqual(await texts(page, rows(1, 2), 4), ['', ''])
      await heard(page, '4 cells cut')
      await cell(page, 'I-5', 4).click()
      await press(page, 'Control+v')
      assert.deepEqual(await texts(page, rows(5, 6), 4), ['10', '20'])
      assert.deepEqual(await texts(page, rows(5, 6), 5), ['1.5', '2.5'])
      await heard(page, '4 cells pasted')
      await press(page, 'Control+z')
      assert.deepEqual(await texts(page, rows(5, 6), 4), ['50', '60'])
      await press(page, 'Control+z')
      assert.deepEqual(await texts(page, rows(1, 2), 4), ['10', '20'])
      assert.equal(await saves(page), 4)
      await page.close()
    },

    async 'pastes from a spreadsheet, and marks what does not fit'() {
      const page = await open('add')
      await cell(page, 'I-1', 3).click()
      await paste(
        page,
        '"Two\nlines"\t1,250\tsoon\tDone\t2026-03-14\tTRUE\r\nB\t7\t8\r\n',
      )
      assert.equal(await cell(page, 'I-1', 4).innerText(), '1250')
      assert.equal(await cell(page, 'I-1', 6).innerText(), 'Done')
      assert.equal(await cell(page, 'I-1', 7).innerText(), '14/03/2026')
      assert.equal(await cell(page, 'I-2', 5).innerText(), '8')
      await heard(page, '8 cells pasted, 1 not')
      const wrong = page.locator('[data-slot=data-grid-message]')
      assert.equal(await wrong.count(), 1)
      assert.equal(await wrong.isVisible(), false)
      await checkAxe(page, 'a cell with a mark')
      await cell(page, 'I-1', 5).hover()
      assert.equal(await wrong.isVisible(), true)
      assert.equal(await wrong.innerText(), 'Enter a number.')
      await press(page, 'Escape')
      assert.equal(await wrong.count(), 0)

      // Rows past the end go to the app.
      await page.evaluate(() => window.table.setGlobalFilter('Item 29'))
      await cell(page, 'I-29', 3).click()
      await paste(page, 'Item 29a\nItem 29b')
      assert.equal(await cell(page, 'N-30', 3).innerText(), 'Item 29b')
      assert.deepEqual(page.errors, [])
      await page.close()
    },

    async 'edits, copies, pastes and fills in a dialog'() {
      const page = await open('dialog')
      const dialog = page.getByRole('dialog', { name: 'A grid in a dialog' })
      await cell(page, 'I-1', 3).dblclick()
      await press(page, 'Control+a')
      await page.keyboard.type('One')
      await press(page, 'Enter')
      assert.equal(await cell(page, 'I-1', 3).innerText(), 'One')
      await press(page, 'F2', 'x', 'Escape')
      assert.equal(await cell(page, 'I-2', 3).innerText(), 'Item 2')
      // The list of a cell is a popup in the popup of the dialog.
      await cell(page, 'I-1', 6).dblclick()
      await page.getByRole('option', { name: 'Still open' }).click()
      assert.equal(await cell(page, 'I-1', 6).innerText(), 'Still open')

      await cell(page, 'I-1', 3).click()
      await press(page, 'Control+c')
      const start = await box(cell(page, 'I-4', 3))
      const end = await box(cell(page, 'I-5', 3))
      await page.mouse.move(start.left + 20, start.top + 10)
      await page.mouse.down()
      await page.mouse.move(end.left + 20, end.top + 10, { steps: 6 })
      await page.mouse.up()
      await press(page, 'Control+v')
      assert.deepEqual(await texts(page, rows(4, 5), 3), ['One', 'One'])
      await fill(page, ['I-5', 3], ['I-6', 3])
      assert.equal(await cell(page, 'I-6', 3).innerText(), 'One')

      await cell(page, 'I-1', 8).focus()
      await press(page, 'Space')
      assert.ok(await cell(page, 'I-1', 8).getByRole('checkbox').isChecked())
      // Back to the cell, and clear the selection. The next one is for the dialog.
      await press(page, 'Escape', 'Escape')
      assert.ok(await dialog.isVisible())
      assert.equal(await page.locator('[role=gridcell][aria-selected=true]').count(), 0)
      await press(page, 'Escape')
      await dialog.waitFor({ state: 'hidden' })
      assert.deepEqual(page.errors, [])
      await page.close()
    },

    async 'leaves the clipboard of an open field to the browser'() {
      const page = await open()
      await cell(page, 'I-1', 3).dblclick()
      await press(page, 'Control+a')
      await paste(page, 'a\tb')
      assert.equal(await page.getByRole('textbox', { name: 'Name' }).inputValue(), 'a\tb')
      await press(page, 'Control+a', 'Control+x')
      assert.equal(await page.getByRole('textbox', { name: 'Name' }).inputValue(), '')
      assert.equal(await saves(page), 0)
      await page.close()
    },

    async 'fills with the handle in every direction, and with the keyboard'() {
      for (const rtl of [false, true]) {
        const page = await open(rtl ? 'dir=rtl' : '')
        await select(page, ['I-1', 4], ['I-2', 4])
        await fill(page, ['I-2', 4], ['I-5', 4], { rtl })
        assert.deepEqual(await texts(page, rows(3, 4, 5), 4), ['30', '20', '10'])
        await heard(page, '2 cells filled, 1 not')
        assert.equal(await page.locator('[role=gridcell][aria-selected=true]').count(), 5)
        await press(page, 'Control+z')
        assert.deepEqual(await texts(page, rows(3, 4, 5), 4), ['30', '40', '50'])

        // Up, over the read-only cell of I-3.
        await cell(page, 'I-6', 4).click()
        await fill(page, ['I-6', 4], ['I-2', 4], { rtl })
        assert.deepEqual(await texts(page, rows(2, 3, 4, 5), 4), ['60', '30', '60', '60'])
        // Towards the end of the row, and back towards its start.
        await cell(page, 'I-7', 4).click()
        await fill(page, ['I-7', 4], ['I-7', 5], { rtl })
        assert.equal(await cell(page, 'I-7', 5).innerText(), '70')
        await cell(page, 'I-6', 5).click()
        await fill(page, ['I-6', 5], ['I-6', 4], { rtl })
        assert.equal(await cell(page, 'I-6', 4).innerText(), '6.5')

        const count = await saves(page)
        await cell(page, 'I-7', 4).click()
        await fill(page, ['I-7', 4], ['I-4', 4], { rtl, release: false })
        await press(page, 'Escape')
        await page.mouse.up()
        await settle(page)
        assert.equal(await saves(page), count, 'Escape stops the fill')

        await select(page, ['I-1', 5], ['I-3', 5])
        await press(page, 'Control+d')
        assert.deepEqual(await texts(page, rows(1, 2, 3), 5), ['1.5', '1.5', '1.5'])
        await select(page, ['I-9', 4], ['I-9', 5])
        await press(page, 'Control+r')
        assert.equal(await cell(page, 'I-9', 5).innerText(), '90')
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'shows the fill handle in the corner, and not on a touch screen'() {
      const handle = (locator) =>
        locator.evaluate((element) => {
          const { content, display, width } = getComputedStyle(element, '::before')
          return content !== 'none' && display !== 'none' ? width : undefined
        })
      const page = await open()
      await select(page, ['I-1', 4], ['I-2', 5])
      assert.equal(await handle(cell(page, 'I-2', 5)), '8px')
      assert.equal(await handle(cell(page, 'I-1', 4)), undefined)
      await page.close()

      const phone = await open('', {
        viewport: { width: 390, height: 700 },
        hasTouch: true,
        isMobile: true,
      })
      await cell(phone, 'I-1', 2).tap()
      assert.equal(await handle(cell(phone, 'I-1', 2)), undefined)
      const { height } = await box(phone.getByRole('button', { name: 'Edit cells' }))
      near(height, 40, 'the button is large enough for a finger')
      await phone.close()
    },

    async 'fills to rows that come into view'() {
      const page = await open('count=500')
      await cell(page, 'I-2', 4).click()
      const start = await box(cell(page, 'I-2', 4))
      const grid = await box(page.getByRole('grid'))
      await page.mouse.move(start.right - 4, start.bottom - 4)
      await page.mouse.down()
      await page.mouse.move(start.left + 20, grid.bottom - 6, { steps: 5 })
      await page.waitForTimeout(800)
      await page.mouse.up()
      await settle(page)
      const [changes] = await page.evaluate(() => window.saves)
      assert.ok(changes.length > 12, `${changes.length} cells filled`)
      assert.ok(changes.every(({ value }) => value === 20))
      await page.close()
    },

    async 'changes a selection with the bulk edit button'() {
      const page = await open()
      const button = page.getByRole('button', { name: 'Edit cells' })
      assert.equal(await button.isDisabled(), true)
      await select(page, ['I-1', 4], ['I-4', 5])
      await button.focus()
      await press(page, 'Enter')
      await page.getByRole('combobox', { name: 'Change' }).waitFor()
      await checkAxe(page, 'bulk edit')
      await page.getByRole('combobox', { name: 'Change' }).click()
      await page.getByRole('option', { name: 'Change numbers by %' }).click()
      const field = page.getByRole('textbox', { name: 'Percentage' })
      await field.fill('lots')
      await press(page, 'Enter')
      await checkAxe(page, 'a wrong percentage')
      await field.fill('-50')
      await press(page, 'Enter')
      assert.deepEqual(await texts(page, rows(1, 2, 3, 4), 4), ['5', '10', '30', '20'])
      assert.deepEqual(await texts(page, rows(1, 4), 5), ['0.75', '2.25'])
      await heard(page, '7 cells changed, 1 not')
      await page.waitForFunction(
        () => document.activeElement?.textContent === 'Edit cells',
      )
      await page.getByRole('button', { name: 'Undo' }).click()
      assert.deepEqual(await texts(page, rows(1, 2, 4), 4), ['10', '20', '40'])
      assert.equal(await saves(page), 2)
      await page.close()
    },

    async 'sums the selection in the status bar'() {
      const page = await open('count=10000')
      await select(page, ['I-1', 3], ['I-2', 5])
      assert.match(await statusBar(page), /^6 cells\s+Average: 8.5\s+Sum: 34$/)
      await paste(page, 'x\t1\t1')
      assert.match(await statusBar(page), /Sum: 4$/)
      await cell(page, 'I-0', 4).click()
      const time = await page.evaluate(async () => {
        const started = performance.now()
        window.table.setCellSelection([
          {
            anchorRowId: 'I-0',
            anchorColumnId: 'amount',
            focusRowId: 'I-9999',
            focusColumnId: 'extra',
          },
        ])
        const bar = document.querySelector('[data-slot=data-table-status-bar]')
        while (!bar.textContent.startsWith('20,000')) {
          await new Promise((done) => setTimeout(done))
        }
        return performance.now() - started
      })
      assert.ok(time < 500, `the sum of 20,000 cells took ${Math.round(time)} ms`)
      await page.close()
    },

    async 'saves changes together, or drops them'() {
      const page = await open('collect&slow')
      const marks = page.locator('[data-slot=data-grid-unsaved]')
      await cell(page, 'I-1', 4).click()
      await paste(page, '1\t2\n3\t4')
      await cell(page, 'I-4', 3).dblclick()
      await page.keyboard.type('!')
      await press(page, 'Enter')
      assert.equal(await marks.count(), 5)
      assert.equal(await saves(page), 0)
      await checkAxe(page, 'cells with a mark')
      await press(page, 'Control+z')
      assert.equal(await marks.count(), 4)
      await page.getByRole('button', { name: 'Save 4' }).click()
      await page.getByRole('button', { name: 'Save 0' }).waitFor()
      assert.equal(await marks.count(), 0)
      assert.deepEqual(await texts(page, rows(1, 2), 4), ['1', '3'])
      assert.deepEqual(
        await page.evaluate(() => window.saves.map((changes) => changes.length)),
        [4],
      )
      await press(page, 'Control+z')
      await cell(page, 'I-1', 4).click()
      await press(page, 'Control+z')
      assert.equal(await marks.count(), 4)
      await page.getByRole('button', { name: 'Discard' }).click()
      await settle(page)
      assert.deepEqual(await texts(page, rows(1, 2), 4), ['1', '3'])
      assert.equal(await marks.count(), 0)
      await page.close()
    },

    async 'puts a whole paste back when it is not saved'() {
      const page = await open('slow&fail')
      await cell(page, 'I-1', 4).click()
      await paste(page, '7\t8\n9\t10')
      assert.deepEqual(await texts(page, rows(1, 2), 5), ['8', '10'])
      await heard(page, 'Could not save')
      const first = await cell(page, 'I-1', 4).evaluate((el) => el.firstChild.textContent)
      assert.match(first, /^10/)
      await page.close()
    },

    async 'works with pinned, hidden and merged cells'() {
      const page = await open('pin&hide&merge=3')
      await cell(page, 'I-3', 2).click()
      await paste(page, 'G\tN\t1\t2\t2026-05-06')
      const [changes] = await page.evaluate(() => window.saves)
      assert.deepEqual(
        changes.map(({ rowId, columnId }) => `${rowId} ${columnId}`),
        [
          'I-3 group',
          'I-4 group',
          'I-5 group',
          ...['name', 'amount', 'extra', 'due'].map((id) => `I-3 ${id}`),
        ].filter((name) => name !== 'I-3 amount'),
      )
      await page.close()
    },

    async 'cuts and pastes from a context menu'() {
      const page = await open()
      await cell(page, 'I-2', 4).click({ button: 'right' })
      await page.getByRole('menuitem', { name: 'Cut' }).click()
      await page.waitForFunction(() => window.saves.length === 1)
      await cell(page, 'I-7', 4).click({ button: 'right' })
      await page.getByRole('menuitem', { name: 'Paste' }).click()
      await page.waitForFunction(() => window.saves.length === 2)
      assert.deepEqual(await texts(page, rows(2, 7), 4), ['', '20'])
      await page.close()
    },

    async 'pastes 10,000 cells without a long wait'() {
      for (const wrong of [false, true]) {
        const page = await open('count=5000')
        await cell(page, 'I-1', 4).click()
        const time = await page.evaluate(async (wrong) => {
          const line = (index) => (wrong ? 'x\ty' : `${index}\t${index}`)
          const text = Array.from({ length: 4999 }, (_, index) => line(index)).join('\n')
          const data = new DataTransfer()
          data.setData('text/plain', text)
          const started = performance.now()
          document.activeElement.dispatchEvent(
            new ClipboardEvent('paste', {
              clipboardData: data,
              bubbles: true,
              cancelable: true,
            }),
          )
          await new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(done)),
          )
          return performance.now() - started
        }, wrong)
        console.log(`  9,998 ${wrong ? 'wrong ' : ''}cells: ${Math.round(time)} ms`)
        assert.ok(time < PASTE_LIMIT_MS, `the paste took ${Math.round(time)} ms`)
        await heard(
          page,
          wrong ? '0 cells pasted, 9,998 not' : '9,997 cells pasted, 1 not',
        )
        assert.ok((await page.locator('[role=row]').count()) < 60)
        await page.close()
      }
    },
  }
}
