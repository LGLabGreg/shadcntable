// An agent that works in a table: the saved run of the docs, its marks and undo.
import assert from 'node:assert/strict'

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }

export function createAgentTests({ open: openPage, settle, near, checkAxe, args }) {
  const open = (search = '', options) => openPage(search, 'agent', options)
  const bar = (page) => page.locator('[data-slot=data-table-agent-bar]')
  const marks = (page) => page.locator('[data-slot=data-grid-agent-change]')
  const box = (locator) =>
    locator.evaluate((element) => element.getBoundingClientRect().toJSON())
  const reminders = (page) =>
    page
      .locator('[role=gridcell][data-column-id=reminder], [role=gridcell]')
      .filter({ hasText: 'Apr 1, 2026' })
  const heard = (page, text) =>
    page.waitForFunction(
      (text) =>
        [...document.querySelectorAll('[aria-live]')].some((region) =>
          region.textContent.includes(text),
        ),
      text,
    )
  const play = async (page) => {
    await page.getByRole('button', { name: 'Play' }).click()
    await page.getByText('I showed the late invoices').waitFor()
    await settle(page)
  }
  const shoot = async (page, name) => {
    if (args.screenshots) {
      await page.screenshot({ path: `${args.screenshots}/agent-${name}.png` })
    }
  }

  return {
    async 'plays the saved run of an agent, marks its changes and undoes them'() {
      for (const { name, search, options } of [
        { name: 'light' },
        { name: 'dark', search: 'dark' },
        { name: 'rtl', search: 'dir=rtl' },
        { name: 'phone', options: PHONE },
      ]) {
        const page = await open(search, options)
        const requests = []
        page.on('request', (request) => requests.push(request.url()))
        await shoot(page, `${name}-before`)
        await play(page)
        assert.equal(await page.locator('ol > li').count(), 6)
        assert.equal(await page.getByText('failed').count(), 0)
        assert.equal(await marks(page).count(), 3)
        assert.equal(await reminders(page).count(), 3)
        const changes = bar(page).locator('[data-slot=badge]')
        assert.deepEqual(await changes.allInnerTexts(), [
          'Filters: Status',
          'Sorting: Amount',
          'Columns',
          '3 cells',
        ])
        await heard(page, 'Changed by the agent')
        await bar(page).scrollIntoViewIfNeeded()
        await settle(page)
        await shoot(page, name)
        await checkAxe(page, `the bar of the agent, ${name}`)

        const undo = page.getByRole('button', { name: 'Undo' })
        if (options) near((await box(undo)).height, 40, 'large enough for a finger')
        await undo.focus()
        await page.keyboard.press('Enter')
        await settle(page)
        assert.equal(await bar(page).count(), 0)
        assert.equal(await marks(page).count(), 0)
        assert.equal(await reminders(page).count(), 0)
        assert.ok(await page.getByRole('columnheader', { name: 'City' }).isVisible())
        await heard(page, 'are undone')
        // Focus isn't lost with the button.
        assert.equal(
          await page.evaluate(() => document.activeElement.ariaLabel),
          'Invoices',
        )
        assert.deepEqual(requests, [])
        assert.deepEqual(page.errors, [])
        await page.close()
      }
    },

    async 'keeps the bar of the agent apart from the one for selected rows'() {
      for (const options of [undefined, PHONE]) {
        const page = await open('bulk', options)
        const { ok } = await page.evaluate(() =>
          window.agentStep('Items', 'sort', [{ column: 'name', desc: true }]),
        )
        assert.ok(ok)
        await settle(page)
        const agentBar = await box(bar(page))
        const bulkBar = await box(page.locator('[data-slot=data-table-bulk-actions]'))
        assert.ok(
          bulkBar.bottom <= agentBar.top || agentBar.bottom <= bulkBar.top,
          `${JSON.stringify(bulkBar)} is over ${JSON.stringify(agentBar)}`,
        )
        await shoot(page, options ? 'bulk-phone' : 'bulk')
        await checkAxe(page, 'both bars')
        await page.close()
      }
    },
  }
}
