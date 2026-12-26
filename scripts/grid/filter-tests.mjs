// The filter bar and the filters in the header, over `DataTable` and `DataGrid`.
import assert from 'node:assert/strict'

export function createFilterTests({ open, settle, checkAxe }) {
  const both = ['', 'grid&']
  const button = (page, name) => page.getByRole('button', { name, exact: true })
  const filters = (page) => page.evaluate(() => window.table.state.columnFilters)
  const rowCount = (page) =>
    page.evaluate(() => window.table.getFilteredRowModel().rows.length)
  const focused = (page) =>
    page.evaluate(() => {
      const { ariaLabel, textContent } = document.activeElement
      return ariaLabel ?? textContent.trim()
    })
  const press = async (page, ...keys) => {
    for (const key of keys) await page.keyboard.press(key)
    await settle(page)
  }
  const waitForFocus = (page, text) =>
    page.waitForFunction((text) => {
      const { ariaLabel, textContent } = document.activeElement
      return (ariaLabel ?? textContent.trim()) === text
    }, text)

  return {
    'adds, changes and removes a filter with the keyboard': async () => {
      for (const search of both) {
        const page = await open(search, 'filters')
        await button(page, 'Add filter').focus()
        await press(page, 'Enter')
        await waitForFocus(page, 'Customer')
        await press(page, 'Enter')
        const input = page.getByRole('textbox', { name: 'Customer', exact: true })
        await input.waitFor()
        await page.waitForFunction(() => document.activeElement.tagName === 'INPUT')
        await page.keyboard.type('hopper')
        // Closing it applies the text at once.
        await press(page, 'Escape')
        assert.deepEqual(await filters(page), [{ id: 'customer', value: 'hopper' }])
        await waitForFocus(page, 'Customer hopper')
        assert.equal(await rowCount(page), 20)

        await button(page, 'Customer contains').focus()
        await press(page, 'Enter')
        await waitForFocus(page, 'contains')
        await press(page, 'ArrowDown', 'Enter')
        await button(page, 'Customer doesn’t contain').waitFor()
        await waitForFocus(page, 'Customer doesn’t contain')
        assert.equal(await rowCount(page), 40)

        await button(page, 'Remove Customer filter').focus()
        await press(page, 'Enter')
        assert.equal(await focused(page), 'Add filter')
        assert.deepEqual(await filters(page), [])
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    'filters from a header without moving in the table': async () => {
      for (const search of both) {
        const page = await open(search, 'filters')
        await button(page, 'Filter City').click()
        await page.getByRole('option', { name: 'Lima 12', exact: true }).waitFor()
        await page.waitForFunction(() => document.activeElement.role === 'combobox')
        await press(page, 'ArrowDown', 'Enter')
        assert.deepEqual(await filters(page), [{ id: 'city', value: ['Lisbon'] }])
        assert.equal(await focused(page), 'Search City')
        await press(page, 'Escape')
        await waitForFocus(page, 'Filter City')
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    'filter bar has no axe violations and fits a phone': async () => {
      for (const search of both) {
        for (const look of ['', '&dark', '&dir=rtl']) {
          const page = await open(`${search}filtered${look}`, 'filters')
          await checkAxe(page, `bar ${search}${look}`)
          await button(page, 'Status is not').click()
          await page.getByRole('menu').waitFor()
          await checkAxe(page, `rules ${search}${look}`)
          await press(page, 'Escape')
          for (const name of ['City Lisbon, Oslo', 'Status Late', 'Paid Yes']) {
            await button(page, name).click()
            await page.getByRole('dialog').waitFor()
            await page.waitForTimeout(200)
            await checkAxe(page, `${name} ${search}${look}`)
            await press(page, 'Escape')
            await page.getByRole('dialog').waitFor({ state: 'hidden' })
          }
          await page.getByRole('button', { name: /^Date Jan/ }).click()
          await page.getByRole('dialog').waitFor()
          await page.waitForTimeout(200)
          // shadcn's Calendar has its month and year selects inside the grid.
          await checkAxe(page, `date ${search}${look}`, ['[data-slot=calendar-grid]'])
          await press(page, 'Escape')
          await button(page, 'Filter Total').click()
          await page.getByRole('spinbutton', { name: 'Min Total' }).waitFor()
          await page.waitForTimeout(200)
          await checkAxe(page, `total ${search}${look}`)
          await page.close()
        }

        const phone = await open(`${search}filtered`, 'filters', {
          viewport: { width: 360, height: 740 },
          hasTouch: true,
          isMobile: true,
        })
        const chips = phone.locator('[data-slot=data-table-filter-bar] button')
        for (const chip of await chips.all()) {
          const { x, width, height } = await chip.boundingBox()
          assert.ok(height >= 40, `a button is ${height}px high`)
          assert.ok(x >= 0 && x + width <= 360, `a button ends at ${x + width}px`)
        }
        await phone.close()
      }
    },
  }
}
