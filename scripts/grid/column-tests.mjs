// Widths, pinning and the sticky header, in `DataTable` and in `DataGrid`.
import assert from 'node:assert/strict'

export function createColumnTests({ open, settle, near, checkAxe }) {
  const openColumns = (search, options) => open(search, 'columns', options)
  const handle = (page, column) =>
    page.getByRole('separator', { name: `Resize ${column}`, exact: true })

  const widths = (page) =>
    page.evaluate(() =>
      Object.fromEntries(
        [...document.querySelectorAll('[role=separator]')].map((element) => [
          element.ariaLabel.replace('Resize ', ''),
          element.closest('[aria-colindex]').getBoundingClientRect().width,
        ]),
      ),
    )
  const center = (locator) =>
    locator.evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return { x: x + width / 2, y: y + height / 2 }
    })
  const drawn = (page) => page.evaluate(() => window.drawn)

  /** Every body cell lines up with its header. */
  async function checkAligned(page, label) {
    const offset = await page.evaluate(() => {
      const headers = [...document.querySelectorAll('[role=separator]')].map((element) =>
        element.closest('[aria-colindex]'),
      )
      return Math.max(
        ...headers.flatMap((header) => {
          const { left, right } = header.getBoundingClientRect()
          const cells = document.querySelectorAll(
            `:is(td, [role=gridcell])[aria-colindex="${header.ariaColIndex}"]:not(:empty)`,
          )
          return [...cells].map((cell) => {
            const box = cell.getBoundingClientRect()
            return Math.max(Math.abs(box.left - left), Math.abs(box.right - right))
          })
        }),
      )
    })
    assert.ok(offset < 1, `${label}: cells are off by ${offset}`)
  }

  const both = ['', 'grid']

  return {
    async 'fills the table, and scrolls when it is too narrow'() {
      for (const search of both) {
        const page = await openColumns(`${search}&width=1100px`)
        const wide = await widths(page)
        // Pinned columns keep their size. The others share the rest.
        near(wide.id, 130, 'id')
        near(wide.total, 130, 'total')
        near(wide.customer / wide.city, 200 / 150, 'share')
        near(wide.customer + wide.city + wide.notes, 1100 - 34 - 300, 'sum')
        await page.close()

        const small = await openColumns(`${search}&width=700px`)
        const narrow = await widths(small)
        near(narrow.customer, 200, 'customer')
        near(narrow.notes, 250, 'notes')
        await small.close()
      }
    },

    async 'resizes by drag without drawing rows'() {
      for (const table of both) {
        for (const direction of ['ltr', 'rtl']) {
          const search = `${table}&dir=${direction}`
          const page = await openColumns(search)
          const outward = direction === 'rtl' ? -1 : 1
          // The end of a column moves with the pointer, or the start when it is
          // pinned to the end.
          for (const [column, sign] of [
            ['id', outward],
            ['city', outward],
            ['total', -outward],
          ]) {
            const label = `${search} ${column}`
            const before = await widths(page)
            const from = await center(handle(page, column))
            await page.mouse.move(from.x, from.y)
            await page.mouse.down()
            const count = await drawn(page)
            await page.mouse.move(from.x + sign * 20, from.y, { steps: 4 })
            await page.mouse.move(from.x + sign * 60, from.y, { steps: 4 })
            await settle(page)
            assert.equal(await drawn(page), count, `${label} draws no rows`)
            near((await widths(page))[column], before[column] + 60, label)
            near((await center(handle(page, column))).x, from.x + sign * 60, label)
            await checkAligned(page, label)
            await page.mouse.up()
            await settle(page)
            near((await widths(page))[column], before[column] + 60, `${label}, dropped`)
            near((await center(handle(page, column))).x, from.x + sign * 60, label)
            assert.ok((await drawn(page)) > count)
          }
          await page.close()
        }
      }
    },

    async 'puts the width back on Escape, and keeps to the smallest'() {
      for (const search of both) {
        const page = await openColumns(search)
        const before = await widths(page)
        const from = await center(handle(page, 'customer'))
        const drag = async () => {
          await page.mouse.move(from.x, from.y)
          await page.mouse.down()
          await page.mouse.move(from.x - 400, from.y, { steps: 4 })
          await settle(page)
          near((await widths(page)).customer, 100, 'minSize')
        }
        await drag()
        await page.keyboard.press('Escape')
        await page.mouse.up()
        await settle(page)
        assert.deepEqual(await widths(page), before, search)
        await drag()
        await page.mouse.up()
        await settle(page)
        near((await widths(page)).customer, 100, 'minSize, dropped')
        await page.close()
      }
    },

    async 'resizes by touch'() {
      for (const search of both) {
        const page = await openColumns(search, { hasTouch: true })
        const before = await widths(page)
        const { x, y } = await center(handle(page, 'city'))
        const client = await page.context().newCDPSession(page)
        const touch = (type, touchPoints) =>
          client.send('Input.dispatchTouchEvent', { type, touchPoints })
        await touch('touchStart', [{ x, y }])
        for (const step of [10, 25, 50]) await touch('touchMove', [{ x: x + step, y }])
        await touch('touchEnd', [])
        await settle(page)
        near((await widths(page)).city, before.city + 50, search)
        await page.close()
      }
    },

    async 'fits the content on a double-click and on Enter'() {
      for (const search of both) {
        const page = await openColumns(`${search}&width=700px`)
        await handle(page, 'notes').dblclick({ position: { x: 5, y: 5 } })
        await settle(page)
        const { notes } = await widths(page)
        assert.ok(notes > 260 && notes < 450, `${search} ${notes}`)
        const isCut = await page
          .locator('[aria-colindex="5"]:is(td, [role=gridcell]):not(:empty)')
          .first()
          .evaluate((element) => element.scrollWidth > element.clientWidth)
        assert.equal(isCut, false, search)
        assert.equal(
          await handle(page, 'notes').getAttribute('aria-valuenow'),
          `${notes}`,
        )

        await handle(page, 'city').focus()
        await page.keyboard.press('Enter')
        await settle(page)
        assert.ok((await widths(page)).city < 150, search)
        await checkAligned(page, search)
        await page.close()
      }
    },

    async 'resizes with the arrow keys'() {
      for (const table of both) {
        for (const direction of ['ltr', 'rtl']) {
          const page = await openColumns(`${table}&dir=${direction}`)
          const wider = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
          const narrower = direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
          if (table === 'grid') {
            // Through the grid, as someone without a mouse gets there.
            await page.locator('[role=columnheader][aria-colindex="4"]').focus()
            await page.keyboard.press('F2')
            await page.keyboard.press('Tab')
          } else {
            await page.getByRole('button', { name: 'City', exact: true }).focus()
            await page.keyboard.press('Tab')
          }
          const city = handle(page, 'city')
          assert.ok(await city.evaluate((element) => element === document.activeElement))
          const before = await widths(page)
          assert.equal(
            await city.getAttribute('aria-valuetext'),
            `${Math.round(before.city)} pixels`,
          )
          await page.keyboard.press(wider)
          await page.keyboard.press(wider)
          await page.keyboard.press(narrower)
          await settle(page)
          near((await widths(page)).city, before.city + 10, `${table} ${direction}`)
          near((await widths(page)).customer, before.customer, 'the column before it')
          assert.ok(await city.evaluate((element) => element === document.activeElement))

          await handle(page, 'total').focus()
          await page.keyboard.press(narrower)
          await settle(page)
          near((await widths(page)).total, 140, 'pinned to the end')
          await page.close()
        }
      }
    },

    async 'pins under a group, and keeps focus'() {
      for (const table of both) {
        for (const direction of ['ltr', 'rtl']) {
          const search = `${table}&width=700px&dir=${direction}`
          const page = await openColumns(search)
          await page.getByRole('button', { name: 'City', exact: true }).click()
          await page.getByRole('menuitem', { name: 'Pin to start' }).click()
          await settle(page)
          assert.equal(
            await page.evaluate(() => document.activeElement.textContent),
            'City',
            `${search} focus`,
          )
          const city = page.locator('[aria-colindex="3"]', { hasText: 'Lisbon' }).first()
          const x = async () => (await center(city)).x
          const before = await x()
          await page.evaluate((rtl) => {
            const scroller = document.querySelector(
              '[data-slot=table-container], [role=grid]',
            )
            scroller.scrollLeft = rtl ? -150 : 150
          }, direction === 'rtl')
          await settle(page)
          near(await x(), before, `${search} stays`)
          await checkAligned(page, search)
          // One group header above the pinned column, and one above the other.
          const groups = page.getByRole('columnheader', { name: 'Buyer' })
          assert.equal(await groups.count(), 2, search)
          // Nothing shows through, in a plain, selected and hovered row.
          await page.evaluate(() => window.table.setRowSelection({ 'ORD-0': true }))
          await page.getByText('ORD-3', { exact: true }).hover()
          await page.waitForTimeout(250)
          for (const order of ['ORD-0', 'ORD-3', 'ORD-6']) {
            const color = await page
              .getByText(order, { exact: true })
              .evaluate((element) => getComputedStyle(element).backgroundColor)
            assert.doesNotMatch(color, /\/ 0|rgba\(.*, 0(\.\d+)?\)|transparent/, order)
          }
          await page.getByRole('button', { name: 'City', exact: true }).click()
          await page.getByRole('menuitem', { name: 'Unpin' }).click()
          await settle(page)
          assert.equal(await groups.count(), 1, search)
          await page.close()
        }
      }
    },

    async 'keeps the header in a table with its own height'() {
      for (const search of ['sticky=table', 'sticky=table&width=700px']) {
        const page = await openColumns(search)
        const header = page.getByRole('button', { name: 'City', exact: true })
        const before = await center(header)
        await page
          .locator('[data-slot=table-container]')
          .evaluate((element) => (element.scrollTop = 500))
        near((await center(header)).y, before.y, search)
        await header.click()
        await page.getByRole('menuitem', { name: 'Sort descending' }).click()
        await page.close()
      }
    },

    async 'keeps the header on a page that scrolls'() {
      const page = await openColumns('sticky=page')
      await page.evaluate(() => window.scrollTo(0, 700))
      const { y } = await center(page.getByRole('button', { name: 'City', exact: true }))
      // The second header row, at the top of the page.
      assert.ok(y > 40 && y < 82, `the header is at ${y}`)
      const top = await page.evaluate(
        () => document.elementFromPoint(300, 20)?.closest('th')?.textContent,
      )
      assert.equal(top, 'Buyer')
      await page.close()
    },

    async 'has no axe violations with sized and pinned columns'() {
      for (const search of ['', 'grid', 'sticky=table&dark', 'sticky=page&dir=rtl']) {
        const page = await openColumns(`${search}&width=700px`)
        await checkAxe(page, search)
        await page.getByRole('button', { name: 'City', exact: true }).click()
        await page.waitForTimeout(250)
        await checkAxe(page, `${search} with a menu`)
        assert.deepEqual(page.errors, [], search)
        await page.close()
      }
    },
  }
}
