// Groups, trees, detail panels and footers, in `DataTable` and in `DataGrid`.
import assert from 'node:assert/strict'

export function createGroupTests({ open, settle, near, checkAxe }) {
  const SCROLLER = '[data-slot=table-container], [role=grid], [role=treegrid]'
  const DETAIL = '[data-slot=data-table-detail], [data-detail]'
  const FOOTER = 'tfoot tr, [data-footer]'

  const row = (page, id) => page.locator(`[data-row-id="${id}"]`)
  const expand = (page, id) => row(page, id).getByRole('button', { name: /^Expand row/ })
  const box = (locator) =>
    locator.evaluate((element) => element.getBoundingClientRect().toJSON())
  const scrollTo = async (page, position) => {
    await page.locator(SCROLLER).evaluate((element, position) => {
      Object.assign(element, position)
    }, position)
    await settle(page)
  }
  const focusedRow = (page) =>
    page.evaluate(() => {
      const row = document.activeElement.closest('[role=row]')
      return row.dataset.rowId ?? ('footer' in row.dataset ? 'footer' : 'detail')
    })
  /** The rows in view touch each other, without a gap and without an overlap. */
  const checkRows = async (page, label) => {
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll('[data-slot=data-grid-body] > [role=row]')]
        .map((element) => element.getBoundingClientRect().toJSON())
        .sort((a, b) => a.top - b.top),
    )
    const { top, bottom } = await box(page.locator(SCROLLER))
    const seen = rows.filter((row) => row.bottom > top && row.top < bottom)
    assert.ok(seen.length > 1, `${label} shows ${seen.length} rows`)
    seen.slice(1).forEach((row, index) => near(row.top, seen[index].bottom, label))
  }

  return {
    async 'groups 10,000 rows and moves through them with the keyboard'() {
      const page = await open('grid&count=10000&group=region,status', 'groups')
      const grid = page.locator(SCROLLER)
      assert.equal(await grid.getAttribute('role'), 'treegrid')
      assert.equal(await grid.getAttribute('aria-rowcount'), '5')
      await row(page, 'region:Europe').locator('[aria-colindex="2"]').focus()
      await page.keyboard.press('Enter')
      await page.keyboard.press('ArrowDown')
      assert.equal(await focusedRow(page), 'region:Europe>status:Paid')
      await page.keyboard.press('ArrowRight')
      await page.keyboard.press('Enter')
      await settle(page)
      assert.equal(await focusedRow(page), 'region:Europe>status:Paid')
      assert.equal(await grid.getAttribute('aria-rowcount'), '1674')
      for (let press = 0; press < 30; press++) await page.keyboard.press('ArrowDown')
      assert.equal(await focusedRow(page), 'ORD-174')
      await checkRows(page, 'after 30 presses')
      await page.keyboard.press('Control+End')
      assert.equal(await focusedRow(page), 'footer')
      await page.keyboard.press('ArrowUp')
      assert.equal(await focusedRow(page), 'region:Africa')
      await page.keyboard.press('Control+Home')
      await settle(page)

      // Everything open, and closed again.
      await page.evaluate(() => window.table.toggleAllRowsExpanded(true))
      await settle(page)
      assert.equal(await grid.getAttribute('aria-rowcount'), '10011')
      assert.ok((await page.locator('[role=row]').count()) < 40)
      await scrollTo(page, { scrollTop: 200_000 })
      await checkRows(page, 'in the middle')
      await page.evaluate(() => window.table.toggleAllRowsExpanded(false))
      await settle(page)
      assert.equal(await grid.getAttribute('aria-rowcount'), '5')
      assert.deepEqual(page.errors, [])
      await page.close()
    },

    async 'opens panels of any height between virtual rows'() {
      for (const search of ['', '&measure', '&dir=rtl']) {
        const page = await open(`grid&detail&count=10000${search}`, 'groups')
        for (const id of ['ORD-1', 'ORD-3']) {
          await expand(page, id).click()
          await settle(page)
        }
        const [panel] = await page.locator(DETAIL).all()
        const { height, bottom } = await box(panel)
        assert.ok(height > 60, `${search} is ${height} high`)
        near((await box(row(page, 'ORD-2'))).top, bottom, `${search} the row below`)
        await checkRows(page, search)

        // Focus reaches the panel and what is in it.
        await expand(page, 'ORD-1').focus()
        await page.keyboard.press('ArrowDown')
        assert.equal(await focusedRow(page), 'detail')
        await page.keyboard.press('Enter')
        await page.keyboard.press('Tab')
        const name = await page.evaluate(() => document.activeElement.textContent)
        assert.equal(name, 'Delete ORD-1')
        await page.keyboard.press('Escape')
        await page.keyboard.press('ArrowDown')
        assert.equal(await focusedRow(page), 'ORD-2')

        // Panels that scroll away and come back.
        await scrollTo(page, { scrollTop: 100_000 })
        await checkRows(page, `${search} further down`)
        await scrollTo(page, { scrollTop: 0 })
        await checkRows(page, `${search} back at the top`)
        assert.equal(await page.locator(DETAIL).count(), 2)
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'keeps panels as wide as the table while the columns scroll'() {
      for (const search of ['', 'grid', 'dir=rtl', 'grid&dir=rtl']) {
        const page = await open(`${search}&detail&width=500px`, 'groups')
        await expand(page, 'ORD-1').click()
        const rtl = search.includes('rtl')
        await scrollTo(page, { scrollLeft: rtl ? -200 : 200 })
        const view = await page.locator(SCROLLER).evaluate((element) => {
          const { left } = element.getBoundingClientRect()
          const start = left + element.clientLeft
          return { start, end: start + element.clientWidth }
        })
        const text = await box(page.getByText('Details of ORD-1'))
        assert.ok(text.left >= view.start && text.right <= view.end + 1, search)
        assert.ok(
          await expand(page, 'ORD-1').evaluate((e) => e === document.activeElement),
        )
        await page.close()
      }
    },

    async 'keeps the footer in view, in line with its columns'() {
      for (const search of ['', 'grid', 'dir=rtl', 'grid&dir=rtl', 'grid&count=500']) {
        const page = await open(`${search}&width=600px`, 'groups')
        await page.evaluate(() => {
          window.table.setColumnSizing({ id: 260 })
          window.table.setRowPinning({ top: [], bottom: ['ORD-5'] })
        })
        const rtl = search.includes('rtl')
        for (const scrollTop of [0, 300, 100_000]) {
          await scrollTo(page, { scrollTop, scrollLeft: rtl ? -150 : 150 })
          const footer = await box(page.locator(FOOTER))
          const bottom = await page
            .locator(SCROLLER)
            .evaluate((e) => e.getBoundingClientRect().top + e.clientTop + e.clientHeight)
          near(footer.bottom, bottom, `${search} at the bottom at ${scrollTop}`)
          near((await box(row(page, 'ORD-5'))).bottom, footer.top, `${search} pinned row`)
        }
        const offsets = await page.evaluate((selector) => {
          const headers = [...document.querySelectorAll('th, [role=columnheader]')]
          return [...document.querySelector(selector).children].map((cell, index) => {
            const a = cell.getBoundingClientRect()
            const b = headers[index].getBoundingClientRect()
            return Math.max(Math.abs(a.left - b.left), Math.abs(a.right - b.right))
          })
        }, FOOTER)
        assert.ok(Math.max(...offsets) < 1, `${search} columns: ${offsets}`)
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'opens a tree, and closes it from inside'() {
      const page = await open('grid&tree&count=10000', 'groups')
      await row(page, 'ORD-1').locator('[aria-colindex="2"]').focus()
      await page.keyboard.press('Enter')
      await page.keyboard.press('ArrowDown')
      await settle(page)
      const first = row(page, 'ORD-4')
      for (const [name, value] of Object.entries({
        'aria-level': '2',
        'aria-posinset': '1',
        'aria-expanded': 'false',
      })) {
        assert.equal(await first.getAttribute(name), value, name)
      }
      // The row with focus is gone. Focus goes to the next one.
      await page.evaluate(() => window.table.toggleAllRowsExpanded(false))
      await settle(page)
      assert.equal(await focusedRow(page), 'ORD-2')
      await page.close()
    },

    async 'has no axe violations with groups, trees and panels'() {
      for (const search of ['', 'grid', 'grid&dark', 'grid&dir=rtl', 'grid&count=500']) {
        for (const mode of ['group=region,status', 'tree', 'detail', 'tree&detail']) {
          const page = await open(`${search}&${mode}`, 'groups')
          await page.evaluate(() => window.table.toggleAllRowsExpanded(true))
          await settle(page)
          await checkAxe(page, `${search}&${mode}`)
          assert.deepEqual(page.errors, [], `${search}&${mode}`)
          await page.close()
        }
      }
    },
  }
}
