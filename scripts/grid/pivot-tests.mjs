// The panel of a pivot table, and its result in `DataTable` and in `DataGrid`.
import assert from 'node:assert/strict'

export function createPivotTests({ open, settle, checkAxe }) {
  const list = (page, name) => page.getByRole('group', { name, exact: true })
  const field = (page, id) => page.locator(`[data-pivot-field="${id}"]`)
  const pivot = (page) => page.evaluate(() => window.source.store.get().pivot)
  const isFocused = (locator) =>
    locator.evaluate((element) => element === document.activeElement)
  const headers = (page) =>
    page
      .locator('th, [role=columnheader]')
      .evaluateAll((cells) => cells.map(({ textContent }) => textContent))
  const row = (page, id) => page.locator(`[data-row-id="${id}"]`)

  async function drag(page, id, to) {
    const from = await field(page, id).boundingBox()
    const target = await list(page, to).boundingBox()
    await page.mouse.move(from.x + 20, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(from.x + 30, from.y + from.height / 2 + 6, { steps: 3 })
    await page.mouse.move(target.x + target.width / 2, target.y + target.height - 6, {
      steps: 8,
    })
    await settle(page)
    await page.mouse.up()
    await settle(page)
  }

  return {
    async 'moves pivot fields by drag'() {
      for (const search of ['', 'grid', 'dir=rtl', 'grid&dir=rtl']) {
        const page = await open(search, 'pivot')
        assert.deepEqual(await headers(page), [
          'Region',
          'Status',
          'Q1',
          'Q2',
          'Q3',
          'Q4',
          'Total',
        ])
        await drag(page, 'status', 'Columns')
        assert.deepEqual(await pivot(page), {
          rows: ['region'],
          columns: ['quarter', 'status'],
          values: [{ field: 'amount', fn: 'sum' }],
        })
        await drag(page, 'quarter', 'Fields')
        const shown = await headers(page)
        assert.deepEqual(shown, ['Region', 'Open', 'Paid', 'Total'], search)
        await page.close()
      }
    },

    async 'moves pivot fields with the keyboard, and keeps the focus'() {
      for (const search of ['', 'grid', 'dir=rtl']) {
        const page = await open(search, 'pivot')
        const forward = search === 'dir=rtl' ? 'ArrowLeft' : 'ArrowRight'
        await field(page, 'customer').focus()
        await page.keyboard.press('Space')
        await page.keyboard.press(forward)
        await page.keyboard.press('Escape')
        await settle(page)
        assert.deepEqual((await pivot(page)).rows, ['region', 'status'], search)
        await page.keyboard.press('Space')
        await page.keyboard.press(forward)
        await page.keyboard.press('Space')
        await settle(page)
        assert.ok((await pivot(page)).rows.includes('customer'), search)
        assert.ok(await isFocused(field(page, 'customer')), `${search} focus`)
        await page.close()
      }
    },

    async 'moves pivot fields from their menu, and keeps the focus'() {
      const page = await open('grid', 'pivot')
      const options = page.getByRole('button', { name: 'Options for Status' })
      await options.focus()
      await page.keyboard.press('Enter')
      await page.getByRole('menuitem', { name: 'Move to Columns' }).press('Enter')
      await settle(page)
      assert.deepEqual((await pivot(page)).columns, ['quarter', 'status'])
      assert.ok(await isFocused(field(page, 'status')))
      await page.getByRole('button', { name: 'Options for Amount' }).click()
      await page.getByRole('menuitemradio', { name: 'Average' }).click()
      assert.equal(await field(page, 'amount').textContent(), 'Average of Amount')
      await page.close()
    },

    async 'opens and sorts a long pivot table in a grid'() {
      const page = await open('grid&count=10000&rows=customer,status', 'pivot')
      const grid = page.locator('[role=treegrid]')
      // One header row, 500 customers and the totals.
      assert.equal(await grid.getAttribute('aria-rowcount'), '502')
      assert.ok((await page.locator('[role=row]').count()) < 40)
      const first = row(page, 'customer:Customer 0')
      await first.locator('[aria-colindex="1"]').focus()
      await page.keyboard.press('Enter')
      await settle(page)
      assert.equal(await grid.getAttribute('aria-rowcount'), '503')
      await page.evaluate(() =>
        window.table.setSorting([{ id: 'quarter:Q1>amount:sum', desc: true }]),
      )
      await settle(page)
      const highest = await page.evaluate(() => {
        const get = (row) => row.getValue('quarter:Q1>amount:sum') ?? 0
        const { rows } = window.table.getRowModel()
        return get(rows[0]) === Math.max(...rows.map(get))
      })
      assert.ok(highest)
      await page.close()
    },

    async 'drags pivot fields by their grip on a touch screen, and scrolls elsewhere'() {
      const page = await open('width=360px&count=2000&rows=customer', 'pivot', {
        viewport: { width: 390, height: 500 },
        hasTouch: true,
        isMobile: true,
      })
      const client = await page.context().newCDPSession(page)
      const swipe = async (x, from, to) => {
        const touch = (type, y) =>
          client.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: y === undefined ? [] : [{ x, y }],
          })
        await touch('touchStart', from)
        for (let step = 1; step <= 10; step++) {
          await touch('touchMove', from + ((to - from) * step) / 10)
          await page.waitForTimeout(20)
        }
        await touch('touchEnd')
        await page.waitForTimeout(200)
      }
      const before = await pivot(page)
      const region = await field(page, 'region').boundingBox()
      const y = region.y + region.height / 2
      await swipe(region.x + 100, y, y - 60)
      assert.ok((await page.evaluate(() => scrollY)) > 20, 'the page scrolls')
      assert.deepEqual(await pivot(page), before)

      await page.evaluate(() => scrollTo(0, 0))
      const rows = await list(page, 'Rows').boundingBox()
      await swipe(region.x + 14, y, rows.y + rows.height - 6)
      assert.deepEqual((await pivot(page)).rows, ['customer', 'region'])
      await page.close()
    },

    async 'has tall enough pivot fields on a touch screen'() {
      const page = await open('width=360px', 'pivot', {
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })
      for (const button of await page.locator('li button').all()) {
        const { height } = await button.boundingBox()
        assert.ok(height > 39.9, `${height} high`)
      }
      await page.close()
    },

    async 'has no axe violations with a pivot table'() {
      for (const search of [
        '',
        'grid',
        'grid&dark&two',
        'grid&dir=rtl',
        'two&width=360px',
      ]) {
        const page = await open(search, 'pivot')
        await page.evaluate(() => window.table.toggleAllRowsExpanded(true))
        await settle(page)
        await checkAxe(page, search)
        await page.close()
      }
    },
  }
}
