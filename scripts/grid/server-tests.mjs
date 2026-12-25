// Rows that come from a server: infinite scroll, paging and errors.
import assert from 'node:assert/strict'

export function createServerTests({ open: openPage, settle, near, checkAxe }) {
  const open = async (search = '', options) => {
    const page = await openPage(search, 'server', options)
    await page.locator('[data-row-id], [role=alert] button').first().waitFor()
    await settle(page)
    return page
  }
  const TABLES = ['', 'grid']
  const requests = (page) => page.evaluate(() => window.requests)
  const loaded = (page) => page.evaluate(() => window.table.getRowModel().rows.length)
  const waitForRows = async (page, count) => {
    await page.waitForFunction(
      (count) => window.table.getRowModel().rows.length === count,
      count,
    )
    await settle(page)
  }
  const scroller = (page) => page.locator('[data-slot=table-container], [role=grid]')
  const toEnd = (page) =>
    scroller(page).evaluate((element) => (element.scrollTop = element.scrollHeight))
  const wait = (page) => page.waitForTimeout(400)
  const setFailing = (page, failing) =>
    page.evaluate((failing) => (window.failing = failing), failing)
  const row = (page, id) => page.locator(`[data-row-id="${id}"]`)
  const place = async (locator) => (await locator.boundingBox()).y

  return {
    async 'loads only what fills the table, and then waits'() {
      for (const table of TABLES) {
        for (const paging of ['', '&page']) {
          const page = await open(`${table}&size=5${paging}`)
          // The table is 400 px high and the window 800 px, with 300 px ahead.
          await page.waitForTimeout(1500)
          const count = await loaded(page)
          const [min, max] = paging ? [15, 35] : [10, 25]
          assert.ok(count >= min && count <= max, `${table}${paging}: ${count} rows`)
          assert.equal((await requests(page)).length, count / 5)
          await wait(page)
          assert.equal(await loaded(page), count, 'goes on without a scroll')
          await page.close()
        }
      }
    },

    async 'loads the next page once, and keeps the scroll place'() {
      for (const table of TABLES) {
        const page = await open(table)
        await toEnd(page)
        const last = row(page, 'I-19')
        const before = await place(last)
        // Scrolling on while it loads must not ask again.
        await scroller(page).evaluate((element) => {
          element.scrollTop -= 5
          element.scrollTop += 5
        })
        await waitForRows(page, 40)
        near(await place(last), before, `${table} moved the rows`)
        await wait(page)
        const cursors = (await requests(page)).map(({ cursor }) => cursor)
        assert.deepEqual(cursors, [null, '20'])
        await page.close()
      }
    },

    async 'stops at the last row'() {
      for (const table of TABLES) {
        const page = await open(`${table}&count=130&size=50`)
        for (const count of [100, 130]) {
          await toEnd(page)
          await waitForRows(page, count)
        }
        await toEnd(page)
        await wait(page)
        assert.equal((await requests(page)).length, 3)
        assert.equal(await row(page, 'I-129').isVisible(), true)
        // The last row shows in full, with nothing below it.
        const gap = await scroller(page).evaluate((element) => {
          const last = element.querySelector('[data-row-id="I-129"]')
          return (
            element.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom
          )
        })
        assert.ok(gap >= -1 && gap < 20, `${table}: ${gap} px below the last row`)
        await page.close()
      }
    },

    async 'says how many rows there are, and when more load'() {
      for (const table of TABLES) {
        const page = await open(table)
        const count = () =>
          page.locator('table, [role=grid]').first().getAttribute('aria-rowcount')
        assert.equal(await count(), '201')
        const status = page.locator('[data-slot=data-table-load-more] [role=status]')
        assert.equal(await status.textContent(), '20 of 200 rows loaded')
        await toEnd(page)
        await page.getByText('Loading more rows...').waitFor()
        await waitForRows(page, 40)
        assert.equal(await status.textContent(), '40 of 200 rows loaded')
        await page.close()

        const unknown = await open(`${table}&unknown`)
        assert.equal(
          await unknown
            .locator('table, [role=grid]')
            .first()
            .getAttribute('aria-rowcount'),
          '-1',
        )
        await unknown.close()
      }
    },

    async 'moves past the last loaded row with the keyboard'() {
      const page = await open('grid&size=50&count=200&delay=300')
      await row(page, 'I-0').locator('[aria-colindex="2"]').focus()
      await page.keyboard.press('Control+End')
      await settle(page)
      const focused = () =>
        page.evaluate(
          () => document.activeElement.closest('[data-row-id]')?.dataset.rowId,
        )
      // The last row, or the row below it that says that more load.
      await page.keyboard.press('ArrowDown')
      await waitForRows(page, 100)
      for (let press = 0; press < 5; press++) await page.keyboard.press('ArrowDown')
      await settle(page)
      const id = Number((await focused())?.slice(2))
      assert.ok(id >= 52 && id <= 56, `focus is on ${await focused()}`)
      await page.close()
    },

    async 'shows a failed next page, and tries again'() {
      for (const table of TABLES) {
        const page = await open(table)
        await setFailing(page, true)
        await toEnd(page)
        const alert = page.locator('[data-slot=data-table-load-more] [role=alert]')
        await alert.waitFor()
        await wait(page)
        assert.equal((await requests(page)).length, 2, 'asked again by itself')
        assert.equal(await loaded(page), 20)
        await toEnd(page)
        await checkAxe(page, `${table} failed next page`)
        await setFailing(page, false)
        await alert.getByRole('button', { name: 'Try again' }).press('Enter')
        await settle(page)
        assert.equal(
          await page.evaluate(() => document.activeElement === document.body),
          false,
          'focus is lost',
        )
        await waitForRows(page, 40)
        await page.close()
      }
    },

    async 'shows a failed first load and a failed refresh'() {
      for (const table of TABLES) {
        for (const paging of ['page', 'infinite']) {
          const page = await open(`${table}&fail&paging=${paging}`)
          const alert = page.getByRole('alert').filter({ hasText: 'Could not load' })
          await alert.waitFor()
          await checkAxe(page, `${table} ${paging} failed`)
          await setFailing(page, false)
          await alert.getByRole('button', { name: 'Try again' }).click()
          await waitForRows(page, 20)
          assert.equal(await alert.count(), 0)

          await setFailing(page, true)
          await page.evaluate(() =>
            window.table.setSorting([{ id: 'amount', desc: true }]),
          )
          await alert.waitFor()
          assert.equal(await loaded(page), 20)
          assert.equal(await row(page, 'I-0').isVisible(), true)
          await checkAxe(page, `${table} ${paging} failed refresh`)
          await page.close()
        }
      }
    },

    async 'reaches the buttons of its messages with Tab'() {
      const focused = (page) => page.evaluate(() => document.activeElement.textContent)
      const header = (page) => page.locator('[role=columnheader][aria-colindex="1"]')

      for (const paging of ['page', 'infinite']) {
        const page = await open(`grid&fail&paging=${paging}`)
        await header(page).focus()
        await page.keyboard.press('Tab')
        assert.equal(await focused(page), 'Try again', `${paging} first load`)
        await setFailing(page, false)
        await page.keyboard.press('Enter')
        await waitForRows(page, 20)
        await page.close()
      }

      const page = await open('grid')
      await setFailing(page, true)
      await toEnd(page)
      await page.locator('[data-slot=data-table-load-more] [role=alert]').waitFor()
      await row(page, 'I-19').locator('[aria-colindex="1"]').focus()
      await page.keyboard.press('Tab')
      assert.equal(await focused(page), 'Try again', 'next page')
      await page.keyboard.press('Tab')
      assert.equal(await focused(page), 'After')
      await setFailing(page, false)
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Enter')
      await waitForRows(page, 40)
      await page.close()

      const empty = await open('grid&paging=page')
      await empty.evaluate(() => window.table.setGlobalFilter('nothing'))
      await empty
        .locator('[data-slot=data-grid-container]')
        .getByRole('button', { name: 'Clear filters' })
        .waitFor()
      await header(empty).focus()
      await empty.keyboard.press('Tab')
      assert.equal(await focused(empty), 'Clear filters')
      await empty.keyboard.press('Enter')
      await waitForRows(empty, 20)
      await empty.close()
    },

    async 'starts at the top again after a sort'() {
      for (const table of TABLES) {
        const page = await open(table)
        await toEnd(page)
        await waitForRows(page, 40)
        await toEnd(page)
        await waitForRows(page, 60)
        await page.evaluate(() => window.table.setSorting([{ id: 'amount', desc: true }]))
        await waitForRows(page, 20)
        await wait(page)
        assert.equal(await scroller(page).evaluate((element) => element.scrollTop), 0)
        assert.equal(await loaded(page), 20)
        assert.equal((await requests(page)).at(-1).cursor, null)
        await page.close()
      }
    },

    async 'searches once after typing, and clears an empty result'() {
      for (const table of TABLES) {
        const page = await open(`${table}&paging=page`)
        await page
          .getByRole('searchbox')
          .or(page.getByPlaceholder('Search'))
          .first()
          .click()
        await page.keyboard.type('nothing', { delay: 30 })
        const clear = page
          .locator('[data-slot=data-table], [data-slot=data-grid-container]')
          .getByRole('button', { name: 'Clear filters' })
        await clear.waitFor()
        assert.deepEqual(
          (await requests(page)).map(({ search }) => search),
          ['', 'nothing'],
        )
        await checkAxe(page, `${table} empty`)
        await clear.click()
        await waitForRows(page, 20)
        await page.close()
      }
    },

    async 'pages with cursors and without a total'() {
      const page = await open('paging=cursor&unknown&count=50')
      const next = page.getByRole('button', { name: 'Go to next page' })
      const first = () =>
        page.locator('[data-slot=table-body] tr').first().getAttribute('data-row-id')
      const goesTo = async (id, label) => {
        await row(page, id).waitFor()
        await page.getByText(label, { exact: true }).waitFor()
        assert.equal(await first(), id)
      }
      await goesTo('I-0', 'Page 1')
      await next.click()
      await goesTo('I-20', 'Page 2')
      await next.click()
      await goesTo('I-40', 'Page 3 of 3')
      assert.equal(await next.isDisabled(), true)
      await page.getByRole('button', { name: 'Go to previous page' }).click()
      await goesTo('I-20', 'Page 2')
      await checkAxe(page, 'cursor')
      await page.close()
    },

    async 'keeps its messages in view in wide tables, right to left and on touch'() {
      for (const table of TABLES) {
        for (const dir of ['ltr', 'rtl']) {
          const page = await open(`${table}&wide&width=340&dir=${dir}`, {
            viewport: { width: 375, height: 700 },
            hasTouch: true,
          })
          await setFailing(page, true)
          await toEnd(page)
          const retry = page.getByRole('button', { name: 'Try again' })
          await retry.waitFor()
          await scroller(page).evaluate(
            (element, dir) => (element.scrollLeft = dir === 'rtl' ? -300 : 300),
            dir,
          )
          await toEnd(page)
          await settle(page)
          const { x, y, width, height } = await retry.boundingBox()
          assert.ok(height >= 40, `${table} ${dir}: ${height} px high`)
          assert.ok(x >= 0 && x + width <= 375, `${table} ${dir}: at ${x}`)
          const hit = await page.evaluate(
            ([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.textContent,
            [x + width / 2, y + height / 2],
          )
          assert.equal(hit, 'Try again')
          assert.deepEqual(page.errors, [])
          await page.close()
        }
      }
    },
  }
}
