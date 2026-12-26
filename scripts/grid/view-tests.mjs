// Links, views, remembered columns and exported files.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import readExcelFile from 'read-excel-file/node'

export function createViewTests({ open, settle, checkAxe }) {
  const TABLES = ['', 'grid']
  const openPage = (search = '', options) => open(search, 'views', options)
  const wait = (page) => page.waitForTimeout(200)
  const button = (page, name) => page.getByRole('button', { name, exact: true })
  const rowIds = (page) =>
    page
      .locator('[data-row-id]')
      .evaluateAll((rows) => rows.map((row) => row.dataset.rowId))
  const titles = (page) =>
    page.evaluate(() =>
      window.table.getHeaderGroups()[0].headers.map(({ column }) => column.id),
    )
  const reload = async (page) => {
    await page.reload()
    await page.locator('[role=gridcell], td').first().waitFor()
    await settle(page)
  }
  const download = async (page, format, name) => {
    await button(page, 'Export').click()
    const group = page.getByRole('group', { name: format })
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      group.getByRole('menuitem', { name }).click(),
    ])
    return { name: file.suggestedFilename(), path: await file.path() }
  }

  return {
    async 'opens the same view from a link'() {
      for (const table of TABLES) {
        const page = await openPage(table)
        await page.evaluate(() => {
          window.table.setColumnFilters([
            { id: 'region', value: ['North', 'West'] },
            { id: 'amount', value: [-100, 600] },
            {
              id: 'day',
              value: { from: new Date(2026, 0, 10), to: new Date(2026, 2, 5) },
            },
          ])
          window.table.setSorting([{ id: 'amount', desc: true }])
        })
        await wait(page)
        await button(page, 'Go to next page').click()
        await wait(page)
        const ids = await rowIds(page)
        assert.equal(ids.length, 10)
        const link = page.url()

        const other = await openPage(link.slice(link.indexOf('?') + 1))
        assert.deepEqual(await rowIds(other), ids, link)
        assert.equal(await other.getByText('Page 2 of').isVisible(), true)
        // The page's own parameters stay, and an empty state leaves none.
        await other.evaluate(() => {
          window.table.resetColumnFilters(true)
          window.table.resetSorting(true)
        })
        await wait(other)
        const left = [...new URL(other.url()).searchParams.keys()]
        assert.deepEqual(left, table ? [table] : [])
        assert.deepEqual([...page.errors, ...other.errors], [])
        await page.close()
        await other.close()
      }
    },

    async 'asks the server for the page of the link, once'() {
      const page = await openPage('server&page=3&size=20&q=O-')
      await page.locator('[data-row-id="O-40"]').waitFor()
      await wait(page)
      const requests = await page.evaluate(() =>
        window.requests.map(({ page, pageSize, search }) => [page, pageSize, search]),
      )
      assert.deepEqual(requests, [[3, 20, 'O-']])
      const { path } = await download(page, 'CSV', /^Filtered/)
      assert.equal((await readFile(path, 'utf8')).match(/^O-\d+/gm).length, 95)
      await page.close()
    },

    async 'remembers the columns after a reload'() {
      for (const table of TABLES) {
        const page = await openPage(table)
        await page.evaluate(() => {
          window.table.setColumnOrder(['day', 'id', 'note', 'region', 'amount'])
          window.table.setColumnVisibility({ note: false })
          window.table.setColumnSizing({ region: 222 })
        })
        await page.evaluate(() =>
          window.table.setColumnPinning({ start: ['amount'], end: [] }),
        )
        const before = await titles(page)
        assert.deepEqual(before, ['amount', 'day', 'id', 'region'])
        await reload(page)
        assert.deepEqual(await titles(page), before)
        const width = await page.evaluate(() =>
          window.table.getColumn('region').getSize(),
        )
        assert.equal(width, 222)
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'saves, opens and deletes a view with the keyboard'() {
      const page = await openPage()
      await page.evaluate(() => window.table.setSorting([{ id: 'amount', desc: true }]))
      await button(page, 'Views').focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog', { name: 'Views' })
      await dialog.waitFor()
      await dialog.getByRole('textbox').focus()
      await page.keyboard.type('Largest first')
      await checkAxe(page, 'views')
      await page.keyboard.press('Enter')
      await wait(page)
      const view = () =>
        dialog.getByRole('button', { name: 'Largest first', exact: true })
      assert.equal(await view().getAttribute('aria-current'), 'true')
      await dialog.getByRole('button', { name: 'Default view' }).focus()
      await page.keyboard.press('Enter')
      await dialog.waitFor({ state: 'hidden' })
      assert.equal((await rowIds(page))[0], 'O-0')
      const focused = () => page.evaluate(() => document.activeElement.textContent)
      assert.equal(await focused(), 'Views', 'focus goes back')

      await reload(page)
      await button(page, 'Views').click()
      await view().click()
      await wait(page)
      assert.equal((await rowIds(page))[0], 'O-94')
      assert.match(page.url(), /sort=amount\.desc/)

      await button(page, 'Largest first').click()
      await dialog.getByRole('button', { name: 'Delete Largest first' }).press('Enter')
      await wait(page)
      assert.equal(await view().count(), 0)
      assert.equal(await focused(), 'Default view')
      assert.deepEqual(page.errors, [])
      await page.close()
    },

    async 'downloads what the table shows as CSV and Excel'() {
      for (const table of TABLES) {
        const page = await openPage(table)
        await page.evaluate(() => {
          window.table.setColumnFilters([{ id: 'amount', value: [-180, -150] }])
          window.table.setSorting([{ id: 'amount', desc: true }])
          window.table.setColumnVisibility({ region: false })
        })
        await settle(page)
        await button(page, 'Export').click()
        await checkAxe(page, 'export')
        await page.keyboard.press('Escape')

        const csv = await download(page, 'CSV', /^Filtered/)
        assert.equal(csv.name, 'orders.csv')
        assert.equal(
          await readFile(csv.path, 'utf8'),
          [
            '\uFEFFOrder,Note,Amount,Day',
            `O-5,"Zoë, ""VIP""",-150,2026-01-06`,
            `O-4,'=1+1,-160,2026-01-05`,
            'O-3,Plain,-170,2026-01-04',
            'O-2,"Two\nlines",-180,2026-01-03',
          ].join('\r\n'),
        )

        const excel = await download(page, 'Excel', /^Filtered/)
        assert.equal(excel.name, 'orders.xlsx')
        const read = await readExcelFile(excel.path)
        const rows = Array.isArray(read[0]) ? read : read[0].data
        assert.deepEqual(rows[2], ['O-4', '=1+1', -160, new Date('2026-01-05')])
        assert.equal(rows.length, 5)
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'fits a phone, right to left and with touch'() {
      for (const search of ['', 'grid&dir=rtl']) {
        const page = await openPage(search, {
          viewport: { width: 375, height: 700 },
          hasTouch: true,
        })
        const fits = async (locator, label) => {
          for (const element of await locator.all()) {
            const { x, width, height } = await element.boundingBox()
            assert.ok(height >= 36, `${label}: ${height} px high`)
            assert.ok(x >= 0 && x + width <= 375, `${label}: at ${x}, ${width} px`)
          }
        }
        await button(page, 'Views').tap()
        const dialog = page.getByRole('dialog', { name: 'Views' })
        await dialog
          .getByRole('textbox')
          .fill('A view with quite a long name for a phone')
        await page.keyboard.press('Enter')
        await wait(page)
        await fits(dialog.getByRole('button'), 'views')
        await checkAxe(page, `phone views ${search}`)
        await page.keyboard.press('Escape')
        await button(page, 'Export').tap()
        await page.getByRole('menuitem').first().waitFor()
        await wait(page)
        await fits(page.getByRole('menuitem'), 'export')
        await checkAxe(page, `phone export ${search}`)
        await page.close()
      }
    },
  }
}
