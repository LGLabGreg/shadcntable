# shadcntable

A shadcn registry of data table components, plus the Next.js website that documents them. People install the components with the shadcn CLI and own the code.

## Commands

| Command               | What it does                                                                    |
| --------------------- | ------------------------------------------------------------------------------- |
| `pnpm dev`            | Starts the website                                                              |
| `pnpm build`          | Builds the website as static files in `out`                                     |
| `pnpm start`          | Serves `out` as Vercel does, with the rules of `vercel.json`                    |
| `pnpm test`           | Runs the tests (`pnpm test:coverage` adds coverage)                             |
| `pnpm typecheck`      | Generates the Next.js route types and runs `tsc`                                |
| `pnpm lint`           | Runs oxlint (`pnpm lint:fix` fixes)                                             |
| `pnpm format`         | Formats with oxfmt (`pnpm format:check` only checks)                            |
| `pnpm registry:build` | Writes `public/r` from `registry.json`. Commit the result.                      |
| `pnpm test:install`   | Installs each item into new apps and builds them. Takes item names and `--app`. |
| `pnpm test:grid`      | Checks both tables in Chromium: layout, scrolling, focus, axe.                  |
| `pnpm test:site`      | Checks `out` in Chromium: requests, links, axe, keyboard, phone. Build first.   |
| `pnpm bench:grid`     | Measures `DataGrid` with 10,000 rows against its targets.                       |
| `pnpm changeset`      | Describes a change for the changelog                                            |

## Where things are

- `registry/components/shadcntable`: the components people install.
- `components/ui`: shadcn components in the `ui-sdk-vega` style. Regenerate them with the shadcn CLI.
- `app`, `components`, `content/docs`: the website.
- `lib/source.ts`: reads the docs with Fumadocs (`fumadocs-mdx` and `fumadocs-core`, no `fumadocs-ui`). The `meta.json` files in `content/docs` have the sections and the order of the pages. `source.config.ts` has the MDX options.
- `components/docs-search.tsx`: the search in the header. `app/search.json/route.ts` writes its index during the build.
- `skills/shadcntable`: the skill that people give their coding agent. A new item goes in its `references/items.md`.
- `scripts/docs-markdown.mjs`: writes the docs as `.md` files and `llms.txt` before each build.
- `test`: the tests. `test/types.test.tsx` holds the type tests.
- `scripts/grid`: the browser test of both tables and the benchmark of `DataGrid`, with their own Vite pages. Both need Playwright on the machine.
- `scripts/site`: the server for `out` and its browser test. It needs Playwright too.
- `scripts/test-install`: the install test and one example page for each item.

## Project rules

- This is a standalone project. Don't base decisions on other projects.
- TanStack Table v9 handles the data. UI SDK (`@ui-sdk/react` and `@ui-sdk/core`) handles keyboard, cell ranges, editing, drag, virtual rows and the agent layer.
- UI SDK only. Don't add Radix or Base UI.
- Keep all grid-level `@ui-sdk` calls in `registry/components/shadcntable/grid`.
- Every feature is opt-in and free.
- No formula engine and no live multiplayer.
- Work on a branch and open a pull request into `main`. `main` only gets it after Greg's review.
- CI runs only lint, format, type check, the unit tests and the registry check, because CI minutes cost money. You run the slow checks before you push: `pnpm build` and `pnpm test:site` after a change to the website, `pnpm test:grid` after a change to the tables or `components/ui`, `pnpm test:install` after a change to `registry` or `registry.json`. After a dependency update, run all of them. Say in the pull request which ones you ran.
- An issue is done only when all of these pass: tests, type check, lint, a clean install into a new app, and a keyboard and screen reader check.

## Adding a feature item

1. Export a fragment (TanStack features, row models, functions) and a `createLocaleSection` from `features/<name>.ts`. Don't edit the base: `data-table` must not import a feature.
2. Constrain components with `WithFeatures<'...'>`, and read the instance inside with `narrowFeatures`. Don't cast anywhere else.
3. A component that reads a table or column needs `'use no memo'`. Its methods use `this`, so don't destructure them.
4. Import other shadcntable files with relative paths, and shadcn files with `@/components/ui/*` and `@/lib/utils`.
5. Add an item to `registry.json`. Each file is in one item only, with the `target` `@components/shadcntable/<same path>`. Own `registryDependencies` are full `https://shadcntable.com/r/` URLs.
6. Add the feature to `features/full.ts` and `data-table-full`, an example to `scripts/test-install/examples`, and type tests for a table without the feature.
7. New Next apps still have TypeScript 5. There, a method in an object literal (`parse(draft) {}`) stops it from finding the types of the call around it. Write an arrow function.

A filter is a file in `filters` that returns `defineFilter(...)`. It needs no change anywhere else.

Write numbers and dates with `usePageLocale()`, and numbers in an English string with `inEnglish()`. `toLocaleString()` alone uses the language of the server in server-rendered HTML. `test/locale.test.tsx` finds English that isn't in a locale section.

## The grid

- `DataGrid` is one UI SDK primitive, `grid/primitive.ts`. New behavior, such as cell ranges, is a `GridExtension` in its own file, passed to `createGridPrimitive`. `test/grid-extension.test.tsx` has an example.
- The first extension that returns `true` from `onKeyDown` keeps the key from the ones after it. Put the extension that adds to another one before it, as in `grid/range-editing.ts`.
- Name cells by row and column id (`GridPlace`). UI SDK's behaviors use positions, and `positionOf` translates. Positions change with a sort.
- Keep the slot props of a cell the same for its whole life. When one changes, UI SDK checks every cell again. Pass what changes as element props.
- Only rows are virtual, from 100 rows. Rendering only the columns in view was tried: it helped slow computers a little and made scrolling sideways worse.
- Don't read a layout size while scrolling. It doubled the script time of each frame.
- `lib/columns.ts` has the widths and pinned places for both tables. Cells read them from CSS variables on the root, so a drag redraws no rows.
- Take rows from `getRowSections`, which has the pinned rows apart. Only the ones in the middle are virtual, so their index in the virtual list isn't their index in the grid.
- `grid/items.ts` turns rows into the grid's rows: open panels and the footer count too, so an item may have no table row to read.
- `lib/reorder.tsx` moves both columns and rows. It finds them by `data-column-id` and `data-row-id`, and draws only a line during a drag. UI SDK's `createReorder` counts rendered items, so it doesn't fit virtual rows.
- A pivot table is a second table. Its columns come from the filtered rows, and filters need the columns of your data, so one table can't have both.
- Take columns from the last header row. `getVisibleLeafColumns` isn't in pinned order.
- A cell must never show old content. Only `valueCell` and cells without a `cell` renderer skip changes in the rest of their row.
- A component in a cell that redraws on its own can have a cell of old data, because the grid skips a value it showed already. Take the latest with `findCell` from `grid/edit-session.ts`.
- Tailwind's `outline-none` also hides `focus:outline-2`. Leave it out.
- Run `pnpm test:grid` and `pnpm bench:grid` after a change to the grid.

## Website hosting

- Every request and build costs money. The website is a static export (`output: 'export'`), and links never prefetch: import `Link` from `@/components/link`.
- An export has no redirects or headers of its own. They are in `vercel.json`. Add a redirect there when the address of a page changes.
- A docs page needs its name in the `meta.json` of its folder. Its example is a file of its own in `components`, listed in `components/mdx/demos.tsx`: two examples in one file are downloaded together.
- `siteConfig.url` is the `www` address, because `shadcntable.com` redirects to it. Canonicals and the sitemap use it. A canonical that redirects keeps pages out of Google. Install commands keep `https://shadcntable.com/r/`.
- A docs page has a short `title` for the page and a `seoTitle` for search results, 46 characters or less, with the words people search for.
- The search runs in the browser. Its index and its code are only downloaded when the dialog opens. Keep it that way: import `components/docs-search-box.tsx` only from `docs-search.tsx`.
- PostHog counts visits without cookies, so the site needs no cookie banner. `instrumentation-client.ts` loads it only when `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` is set, which is only in production. Keep `lib/analytics.ts` out of every other file, or each page downloads it.
- `scripts/vercel-ignore-build.sh` skips a deployment when nothing on the website changed. Push in batches, and check work on a local build.

## UI SDK pitfalls

- Pin `@ui-sdk/core` and `@ui-sdk/react` to the same exact beta. `shadcn add` can write a caret range, so check `package.json` after you run it.
- `Button` and grid parts set their own `data-slot` over yours. Mark them with another attribute, such as `data-expand-row`.
- Keys pressed in a popup bubble to the grid through React's tree. Clicks do too.
- Popups render in place, not in a portal. A popup in a header cell or row is inside the table's DOM:
  - It inherits the table's styles, and selectors such as `[&_tr]:border-b` reach the calendar in it.
  - A row click handler has to ignore events from `[popover]` elements.
  - A test that queries `tbody` or `tr` can find the calendar's. Scope it to `[data-slot="table-body"]`.
- The content of a dialog, sheet, drawer or popover is a `[popover]` too, and a table can be in one. `closest('[popover]')` alone finds it for every cell. Use `closestIn` from `lib/row-props.ts`, which stops at the cell, row or grid.
- Slot handlers run through React's root, so `event.currentTarget` isn't the element. Find it from `event.target`.
- `initialFocus` is skipped for popups that are mounted already open.
- A popover opened from code gives focus back to where it was, not to its trigger. Pass `finalFocus`.
- `CommandEmpty` goes next to `CommandList`, not in it: a listbox can't hold a status message.
- shadcn's UI SDK Slider draws every thumb at the first position.
- In `Command`, `aria-selected` and `data-highlighted` mark the highlighted option. Use `data-checked` and `aria-checked` for the chosen ones.
- When the results of a `Command` with `filter={false}` change, it keeps the highlight on one that is still there, and Enter opens that one. Control `value` to move it to the first.
- `Select` uses `null` for no value, and needs `items` to show the label in server-rendered HTML.
- A menu controller's `open({ event })` warns about a `contextmenu` event. Pass only the `anchor` and `focus`.
- `Calendar` takes ISO date strings, not `Date` objects. In range mode it reports a value only after the second day.
- An agent of UI SDK can call every method of a primitive that starts with `set`, unless the primitive has an `agent` key. Give one that agents must not touch `agent: { actions: [] }`.
- jsdom has no popover API. `vitest.setup.ts` stubs it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
