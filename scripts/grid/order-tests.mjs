// Moving columns and rows, and pinned rows, in `DataTable` and in `DataGrid`.
import assert from 'node:assert/strict'

export function createOrderTests({ open, settle, near, checkAxe }) {
  const both = ['', 'grid']
  const SCROLLER = '[data-slot=table-container], [role=grid]'

  const columnHandle = (page, column) =>
    page.getByRole('button', { name: `Move ${column}`, exact: true })
  const row = (page, id) => page.locator(`[data-row-id="${id}"]`)
  const rowHandle = (page, id) => row(page, id).getByRole('button', { name: 'Move row' })
  const marker = (page) => page.locator('[data-slot=data-table-drop-marker]')

  const columnIds = (page) =>
    page.evaluate(() =>
      window.table
        .getHeaderGroups()
        .at(-1)
        .headers.map(({ column }) => column.id),
    )
  /** The columns as they show, from the first to the last. */
  const shownColumns = (page) =>
    page.evaluate(() =>
      [...document.querySelectorAll('[role=separator][aria-label^=Resize]')]
        .map((element) => ({
          id: element.ariaLabel.replace('Resize ', ''),
          x: element.closest('[aria-colindex]').getBoundingClientRect().x,
        }))
        .sort((a, b) => (document.dir === 'rtl' ? b.x - a.x : a.x - b.x))
        .map(({ id }) => id),
    )
  const order = (page, count = 6) =>
    page.evaluate(
      (count) => window.order.slice(0, count).map((id) => Number(id.slice(4))),
      count,
    )
  const box = (locator) =>
    locator.evaluate((element) => element.getBoundingClientRect().toJSON())
  const middle = async (locator) => {
    const { x, y, width, height } = await box(locator)
    return { x: x + width / 2, y: y + height / 2 }
  }
  const scrollTo = (page, position) =>
    page.locator(SCROLLER).evaluate((element, position) => {
      Object.assign(element, position)
    }, position)
  const hasFocus = (locator) =>
    locator.evaluate((element) => element === document.activeElement)
  const isInFront = (locator) =>
    locator.evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return element.contains(document.elementFromPoint(x + width / 2, y + height / 2))
    })

  async function listen(page) {
    await page.evaluate(() => {
      window.said = []
      new MutationObserver(() => {
        for (const region of document.querySelectorAll('[aria-live]')) {
          const text = region.textContent.trim()
          if (text && window.said.at(-1) !== text) window.said.push(text)
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true })
    })
    return async (text) => {
      await page.waitForTimeout(150)
      const said = await page.evaluate(() => window.said)
      assert.ok(said.includes(text), `"${text}" is not in ${JSON.stringify(said)}`)
    }
  }

  async function pickUp(page, handle) {
    const from = await middle(handle)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 5, from.y + 5, { steps: 2 })
    return from
  }

  /** Drags a handle to a point and drops it there. */
  async function drag(page, handle, to) {
    await pickUp(page, handle)
    await page.mouse.move(to.x, to.y, { steps: 5 })
    await settle(page)
    const line = await box(marker(page))
    await page.mouse.up()
    await settle(page)
    assert.equal(await marker(page).count(), 0)
    return line
  }

  return {
    async 'moves columns by drag, in their own area'() {
      for (const table of both) {
        for (const direction of ['ltr', 'rtl']) {
          const search = `${table}&width=1200px&dir=${direction}`
          const page = await open(search, 'columns')
          const heard = await listen(page)
          const forward = direction === 'rtl' ? -1 : 1
          const header = (id) => page.locator(`[data-column-id="${id}"]`)
          const count = await page.evaluate(() => window.drawn)

          // Past the middle of the next column in the group.
          const city = await box(header('city'))
          const at = await middle(header('city'))
          await pickUp(page, columnHandle(page, 'customer'))
          await page.mouse.move(at.x + forward * 20, at.y, { steps: 5 })
          await settle(page)
          assert.equal(await page.evaluate(() => window.drawn), count, 'draws no rows')
          near(
            (await middle(marker(page))).x,
            forward === 1 ? city.right : city.left,
            `${search} marker`,
          )
          await page.mouse.up()
          await settle(page)
          assert.deepEqual(
            await shownColumns(page),
            ['id', 'city', 'customer', 'notes', 'total'],
            search,
          )
          assert.ok(await hasFocus(columnHandle(page, 'customer')), `${search} focus`)
          await heard('customer moved to position 2 of 2')

          // A column of a group stays in it, however far the pointer goes.
          await drag(page, columnHandle(page, 'city'), await middle(header('total')))
          assert.deepEqual(
            await shownColumns(page),
            ['id', 'customer', 'city', 'notes', 'total'],
            search,
          )
          // One beside a group goes past all of it, and not into the pinned columns.
          await drag(page, columnHandle(page, 'notes'), await middle(header('id')))
          assert.deepEqual(
            await shownColumns(page),
            ['id', 'notes', 'customer', 'city', 'total'],
            search,
          )
          await drag(page, columnHandle(page, 'total'), await middle(header('notes')))
          assert.equal((await shownColumns(page)).at(-1), 'total', search)

          // Within the pinned area.
          const select = await middle(header('select'))
          await drag(page, columnHandle(page, 'id'), {
            ...select,
            x: select.x - forward * 10,
          })
          const pinned = await page.evaluate(
            () => window.table.store.get().columnPinning.start,
          )
          assert.deepEqual(pinned, ['id', 'select'], search)
          assert.equal((await columnIds(page))[0], 'id')

          // Escape leaves everything where it was.
          const before = await columnIds(page)
          await pickUp(page, columnHandle(page, 'customer'))
          const target = await middle(header('city'))
          await page.mouse.move(target.x + forward * 20, target.y, { steps: 3 })
          await page.keyboard.press('Escape')
          await page.mouse.up()
          await settle(page)
          assert.equal(await marker(page).count(), 0)
          assert.deepEqual(await columnIds(page), before, `${search} Escape`)
          assert.deepEqual(page.errors, [])
          await page.close()
        }
      }
    },

    async 'scrolls sideways while a column is dragged to the edge'() {
      for (const table of both) {
        for (const direction of ['ltr', 'rtl']) {
          const search = `${table}&width=600px&dir=${direction}`
          const page = await open(search, 'columns')
          await page.getByRole('button', { name: 'Notes', exact: true }).click()
          await page.getByRole('menuitem', { name: 'Move toward start' }).click()
          await settle(page)
          await scrollTo(page, { scrollLeft: 0, scrollTop: 0 })
          const total = await box(page.locator('[data-column-id="total"]'))
          const { y } = await pickUp(page, columnHandle(page, 'notes'))
          const x = direction === 'rtl' ? total.right + 4 : total.left - 4
          await page.mouse.move(x, y, { steps: 5 })
          await page.waitForTimeout(800)
          const { scrollLeft, scrollTop } = await page
            .locator(SCROLLER)
            .evaluate(({ scrollLeft, scrollTop }) => ({ scrollLeft, scrollTop }))
          assert.ok(Math.abs(scrollLeft) > 100, `${search} scrolled ${scrollLeft}`)
          assert.equal(scrollTop, 0, `${search} stays at the top`)
          await page.mouse.up()
          await settle(page)
          assert.deepEqual(
            await columnIds(page),
            ['select', 'id', 'customer', 'city', 'notes', 'total'],
            search,
          )
          await page.close()
        }
      }
    },

    async 'moves columns with the arrow keys and the menu'() {
      for (const table of both) {
        for (const direction of ['ltr', 'rtl']) {
          const search = `${table}&dir=${direction}`
          const page = await open(search, 'columns')
          const heard = await listen(page)
          const [next, previous] =
            direction === 'rtl'
              ? ['ArrowLeft', 'ArrowRight']
              : ['ArrowRight', 'ArrowLeft']
          if (table === 'grid') {
            // Through the grid, past the menu, the filter and the resize handle.
            await page.locator('[data-column-id="customer"]').focus()
            await page.keyboard.press('F2')
          } else await page.getByRole('button', { name: 'Customer', exact: true }).focus()
          const customer = columnHandle(page, 'customer')
          for (let press = 0; press < 5 && !(await hasFocus(customer)); press++) {
            await page.keyboard.press('Tab')
          }
          await page.keyboard.press(next)
          // The end of the group.
          await page.keyboard.press(next)
          await settle(page)
          assert.deepEqual((await shownColumns(page)).slice(1, 3), ['city', 'customer'])
          await heard('customer moved to position 2 of 2')
          assert.ok(await hasFocus(customer), `${search} focus`)
          await page.keyboard.press(previous)
          await settle(page)
          assert.deepEqual((await shownColumns(page)).slice(1, 3), ['customer', 'city'])
          assert.ok(await hasFocus(customer), `${search} focus`)

          const notes = page.getByRole('button', { name: 'Notes', exact: true })
          await notes.click()
          assert.ok(
            await page.getByRole('menuitem', { name: 'Move toward end' }).isDisabled(),
            'the last of its area',
          )
          await page.getByRole('menuitem', { name: 'Move toward start' }).click()
          await settle(page)
          assert.deepEqual(
            await shownColumns(page),
            ['id', 'notes', 'customer', 'city', 'total'],
            search,
          )
          await heard('notes moved to position 1 of 2')
          assert.ok(await hasFocus(notes), `${search} focus after the menu`)
          await page.close()
        }
      }
    },

    async 'moves rows by drag'() {
      for (const search of ['', 'dir=rtl', 'grid', 'grid&dir=rtl', 'grid&count=500']) {
        const page = await open(search, 'rows')
        const heard = await listen(page)
        const count = await page.evaluate(() => window.drawn)
        const target = await middle(row(page, 'ORD-3'))
        await pickUp(page, rowHandle(page, 'ORD-1'))
        await page.mouse.move(target.x, target.y + 8, { steps: 5 })
        await settle(page)
        assert.equal(await page.evaluate(() => window.drawn), count, 'draws no rows')
        near(
          (await middle(marker(page))).y,
          (await box(row(page, 'ORD-3'))).bottom,
          `${search} marker`,
        )
        await page.mouse.up()
        await settle(page)
        assert.deepEqual(await order(page), [0, 2, 3, 1, 4, 5], search)
        assert.ok(await hasFocus(rowHandle(page, 'ORD-1')), `${search} focus`)
        await heard(`Row moved to position 4 of ${search.includes('500') ? 500 : 30}`)
        // The click that ends a drag selects and opens nothing.
        assert.equal(await page.locator('[data-state=selected]').count(), 0)

        // Back up, above everything: the first place.
        const header = await middle(page.locator('[data-column-id="id"]'))
        await drag(page, rowHandle(page, 'ORD-1'), header)
        assert.deepEqual(await order(page), [1, 0, 2, 3, 4, 5], search)
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'moves rows by touch'() {
      for (const search of both) {
        const page = await open(search, 'rows', { hasTouch: true })
        const { x, y } = await middle(rowHandle(page, 'ORD-0'))
        const to = await middle(row(page, 'ORD-2'))
        const client = await page.context().newCDPSession(page)
        const touch = (type, touchPoints) =>
          client.send('Input.dispatchTouchEvent', { type, touchPoints })
        await touch('touchStart', [{ x, y }])
        for (const step of [20, 50]) await touch('touchMove', [{ x, y: y + step }])
        await touch('touchMove', [{ x, y: to.y + 8 }])
        await touch('touchEnd', [])
        await settle(page)
        assert.deepEqual(await order(page), [1, 2, 0, 3, 4, 5], search)
        await page.close()
      }
    },

    async 'scrolls while a row is dragged to the edge'() {
      for (const search of ['', 'grid', 'grid&count=500', 'grid&count=500&measure']) {
        const page = await open(search, 'rows')
        const scroller = page.locator(SCROLLER)
        const { x } = await pickUp(page, rowHandle(page, 'ORD-1'))
        const { bottom } = await box(scroller)
        await page.mouse.move(x, bottom - 4, { steps: 5 })
        await page.waitForTimeout(900)
        const scrolled = await scroller.evaluate((element) => element.scrollTop)
        assert.ok(scrolled > 300, `${search} scrolled ${scrolled}`)
        await page.mouse.move(x, bottom - 120, { steps: 3 })
        await settle(page)
        const { y } = await middle(marker(page))
        await page.mouse.up()
        await settle(page)
        const at = (await order(page, 500)).indexOf(1)
        assert.ok(at > 8, `${search} moved to ${at}`)
        // It is where the marker was, and still has focus.
        const moved = await box(row(page, 'ORD-1'))
        assert.ok(
          Math.abs(moved.bottom - y) < 3 || Math.abs(moved.top - y) < 3,
          `${search}: dropped at ${y}, and is at ${moved.top}`,
        )
        assert.ok(await hasFocus(rowHandle(page, 'ORD-1')), `${search} focus`)
        await page.close()
      }
    },

    async 'moves rows with the arrow keys, past the rows in view'() {
      for (const search of ['', 'grid', 'grid&count=500', 'grid&count=500&measure']) {
        const page = await open(search, 'rows')
        const handle = rowHandle(page, 'ORD-0')
        if (search) {
          await row(page, 'ORD-0').locator('[aria-colindex="1"]').focus()
          await page.keyboard.press('Enter')
        } else await handle.focus()
        for (let press = 0; press < 25; press++) await page.keyboard.press('ArrowDown')
        await settle(page)
        assert.equal((await order(page, 30)).indexOf(0), 25, search)
        assert.ok(await hasFocus(handle), `${search} focus`)
        assert.ok(await isInFront(handle), `${search} is in view`)

        // From a row that is no longer in view.
        await scrollTo(page, { scrollTop: 0 })
        await settle(page)
        await page.keyboard.press('ArrowUp')
        await settle(page)
        assert.equal((await order(page, 30)).indexOf(0), 24, search)
        assert.ok(await hasFocus(handle), `${search} focus after scrolling`)
        assert.ok(await isInFront(handle), `${search} is in view again`)
        if (search) {
          await page.keyboard.press('Escape')
          await page.keyboard.press('ArrowDown')
          const next = await page.evaluate(
            () => document.activeElement.closest('[data-row-id]').dataset.rowId,
          )
          assert.equal(next, 'ORD-25', `${search} arrow keys move on`)
        }
        await page.close()
      }
    },

    async 'moves rows among the ones a filter shows, and not while sorted'() {
      for (const search of both) {
        const page = await open(search, 'rows')
        await page.evaluate(() =>
          window.table.getColumn('customer').setFilterValue('Ada Lovelace'),
        )
        await settle(page)
        await rowHandle(page, 'ORD-0').focus()
        await page.keyboard.press('ArrowDown')
        await settle(page)
        assert.deepEqual(await order(page), [1, 2, 3, 0, 4, 5], search)
        await page.evaluate(() => {
          window.table.getColumn('customer').setFilterValue(undefined)
          window.table.setSorting([{ id: 'total', desc: true }])
        })
        await settle(page)
        assert.ok(
          await page.getByRole('button', { name: 'Move row' }).first().isDisabled(),
        )
        await page.close()
      }
    },

    async 'keeps pinned rows in view, once'() {
      for (const search of [
        '',
        'dir=rtl',
        'grid',
        'grid&count=500',
        'grid&count=500&measure',
      ]) {
        const page = await open(search, 'rows')
        const heard = await listen(page)
        const choose = async (id, item) => {
          await page
            .getByRole('button', { name: `Actions for ${id}`, exact: true })
            .click()
          await page.getByRole('menuitem', { name: item }).click()
          await settle(page)
          const actions = page.getByRole('button', {
            name: `Actions for ${id}`,
            exact: true,
          })
          assert.ok(await hasFocus(actions), `${search} ${item} focus`)
        }
        await choose('ORD-2', 'Pin to top')
        await heard('Row pinned to the top')
        await choose('ORD-4', 'Pin to top')
        await choose('ORD-3', 'Pin to bottom')
        await heard('Row pinned to the bottom')
        for (const scrollTop of [0, 300, 100_000]) {
          await scrollTo(page, { scrollTop })
          await settle(page)
          const view = await box(page.locator(SCROLLER))
          const header = await box(page.locator('[data-column-id="id"]'))
          const [first, second, last] = [
            await box(row(page, 'ORD-2')),
            await box(row(page, 'ORD-4')),
            await box(row(page, 'ORD-3')),
          ]
          near(first.top, header.bottom, `${search} below the header at ${scrollTop}`)
          near(second.top, first.bottom, `${search} below the first`)
          near(last.bottom, view.bottom, `${search} at the bottom`)
          for (const id of ['ORD-2', 'ORD-3', 'ORD-4']) {
            assert.equal(await row(page, id).count(), 1, `${search} ${id} shows once`)
            assert.ok(await isInFront(row(page, id).getByText(id)), `${search} ${id}`)
          }
        }
        // The last row can be seen in full, above the pinned one. Measured rows
        // turn out taller than expected, so the end moves.
        await scrollTo(page, { scrollTop: 100_000 })
        await settle(page)
        const lastId = search.includes('500') ? 'ORD-499' : 'ORD-29'
        near(
          (await box(row(page, lastId))).bottom,
          (await box(row(page, 'ORD-3'))).top,
          `${search} last row`,
        )
        await choose('ORD-2', 'Unpin')
        await heard('Row unpinned')
        assert.ok(await isInFront(row(page, 'ORD-2').getByText('ORD-2')), search)
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'reaches pinned rows with the arrow keys'() {
      for (const count of [30, 500]) {
        const page = await open(`grid&count=${count}`, 'rows')
        await page.evaluate(() =>
          window.table.setRowPinning({ top: ['ORD-9'], bottom: ['ORD-5', 'ORD-6'] }),
        )
        await settle(page)
        const place = () =>
          page.evaluate(() => {
            const { dataset, ariaRowIndex } = document.activeElement.closest('[role=row]')
            return [dataset.rowId, Number(ariaRowIndex)]
          })
        const press = async (key, times = 1) => {
          for (let press = 0; press < times; press++) {
            await page.keyboard.press(key)
            const isSeen = await isInFront(page.locator('[role=grid] :focus'))
            assert.ok(isSeen, `${count} ${key} hides ${await place()}`)
          }
          return place()
        }
        await page.locator('[role=columnheader][data-column-id="id"]').focus()
        assert.deepEqual(await press('ArrowDown'), ['ORD-9', 2])
        assert.deepEqual(await press('ArrowDown'), ['ORD-0', 3])
        assert.deepEqual(await press('ArrowDown', 12), ['ORD-15', 15])
        assert.deepEqual(await press('PageUp'), await place())
        assert.deepEqual(await press('Control+End'), ['ORD-6', count + 1])
        assert.deepEqual(await press('ArrowUp', 2), [`ORD-${count - 1}`, count - 1])
        assert.deepEqual(await press('ArrowUp', 12), [`ORD-${count - 13}`, count - 13])
        assert.deepEqual(await press('PageDown'), await place())
        assert.equal(
          await page.locator('[role=grid]').getAttribute('aria-rowcount'),
          `${count + 1}`,
        )

        // Pinned rows have no place among the others, so they don't move.
        assert.ok(await rowHandle(page, 'ORD-9').isDisabled())
        await page.close()
      }
    },

    async 'has no axe violations with moving and pinned rows'() {
      for (const search of ['', 'grid&count=500', 'dark', 'grid&dir=rtl']) {
        const page = await open(search, 'rows')
        await page.evaluate(() =>
          window.table.setRowPinning({ top: ['ORD-9'], bottom: ['ORD-5'] }),
        )
        await settle(page)
        await checkAxe(page, search)
        await page.getByRole('button', { name: 'Actions for ORD-1', exact: true }).click()
        await page.waitForTimeout(250)
        await checkAxe(page, `${search} with a menu`)
        await page.keyboard.press('Escape')
        await pickUp(page, rowHandle(page, 'ORD-1'))
        await settle(page)
        await checkAxe(page, `${search} during a drag`)
        await page.mouse.up()
        assert.deepEqual(page.errors, [], search)
        await page.close()
      }
    },
  }
}
