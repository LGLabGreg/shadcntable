# shadcntable

## 1.0.0

### Major Changes

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`acc96e6`](https://github.com/LGLabGreg/shadcntable/commit/acc96e672f19bcdb6791d017ee29cb52a1af8249) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Install each feature on its own. `data-table` is now only the base table. Install `data-table-full` to get every `DataTable` feature, or add the features you need, such as `data-table-sorting` or `data-table-pagination`. `data-table-grid`, `data-table-cell-selection`, `data-table-editing` and `data-table-server` are always separate.
  
  - `useDataTable` needs `features`, made with `dataTableFeatures(sorting, pagination)`. The options of tables and columns are typed from it, and a component without its feature is a type error. `fullFeatures` has every `DataTable` feature.
  - `createDataTableColumnHelper` and `createSelectionColumn` take the features as their first type: `createDataTableColumnHelper<typeof features, Person>()`.
  - `meta.filter` takes the result of a function: `textFilter()`, `selectFilter()`, `multiSelectFilter()`, `numberRangeFilter()`, `dateRangeFilter()`, or your own from `defineFilter()`. The `custom` variant is gone.
  - The header and toolbar with every `DataTable` feature are now `DataTableFullHeader` and `DataTableFullToolbar`. `DataTableColumnHeader` takes its menu items as children, and `DataTableToolbar` only lays out its children.
  - `DataTableViewOptions` moved to `data-table-visibility.tsx`.
  - Translations are split by feature: `<DataTableLocaleProvider sections={[paginationLocale.with({ ... })]}>`, from `data-table-locale-provider.tsx`.
  - `sortFn` and `filterFn` accept only the names that automatic sorting and filtering use. Add others with `dataTableFeatures(sorting, { sortFns: { ... } })`.
  - New: `DataTableSortHeader` sorts with one click and no menu. Sorted columns set `aria-sort`.

### Minor Changes

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`f3ff760`](https://github.com/LGLabGreg/shadcntable/commit/f3ff760fabc80c4ed5e93f76d93beb91d45c009b) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - A skill for coding agents, and the docs as Markdown.
  
  - `npx skills add LGLabGreg/shadcntable` teaches Claude Code, Codex, Cursor and other agents to install and use the tables, and to move an older table to them.
  - Every page of the docs is also a Markdown file: add `.md` to its address. `llms.txt` lists them, and `llms-full.txt` has all of them.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`52e49cf`](https://github.com/LGLabGreg/shadcntable/commit/52e49cfaf7d621fd86ec692ca276090e8a3efac6) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Let the AI agent of your app work with a table, within limits you set.
  
  - New item `data-table-agent`. Put `DataTableAgent` around a `DataTable` or `DataGrid`, and an agent of UI SDK can filter, search, sort, group, select, read rows and change the columns. `can`, `columns` and `hiddenColumns` say what it may do and see.
  - A bar shows what the agent changed. One click takes its whole turn back, and keeps what a person changed since.
  - An agent gets short answers about all rows: counts, totals, groups or at most 50 rows. `onRead` answers from your server.
  - New item `data-table-agent-editing`. With `agentEditing`, an agent changes cells of a `DataGrid` through the same checks as a person, and the cells get a mark. It can't edit without it.
  - A filter made with `defineFilter` can tell an agent the form of its value with `jsonHint`.
  - `DataGrid` no longer offers its internal methods to an agent of UI SDK.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`b33d7d4`](https://github.com/LGLabGreg/shadcntable/commit/b33d7d4029d54f8539ac8a66aae693f4fa44d661) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Filters with counts and rules, a filter bar, and search that forgives typing mistakes.
  
  - New item `data-table-faceting`. Select and multi-select filters show how many rows match each option, and number filters the lowest and highest value. The numbers can come from your server, in `meta.facets`. `options` is optional with it.
  - New item `data-table-filter-bar`. `DataTableFilterBar` lists the active filters, each with a rule such as "is not" or "is before", and adds more.
  - New item `data-table-fuzzy-search`. Use `fuzzySearch` instead of `search` to forgive small typing mistakes and show the best match first.
  - New item `data-table-boolean-filter`, a yes/no filter.
  - `defineFilter` takes `rules` instead of a `filterFn`, and a `summary` for the filter bar. Saved filter values keep working.
  - "Add to sort" in the header menu sorts by several columns, and the headers show their place.
  - Every filter input has a label with the name of its column. The label of the number inputs is now "Min Price" instead of "Min".
  - `fullFeatures` includes faceting, and `fuzzySearch` instead of `search`.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`823483a`](https://github.com/LGLabGreg/shadcntable/commit/823483a827204ab04fe20a553264133672cec747) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Edit cells in place in `DataGrid`.
  
  - New item `data-table-editing`. With `editing` in the features and `cellEditingGrid` passed to `DataGrid`, people change cells with the keyboard, a double click or a tap. `onCellsChange` saves the changes, and a failed save puts the old value back.
  - New items for the editors: `data-table-text-editor`, `data-table-number-editor`, `data-table-date-editor`, `data-table-select-editor` and `data-table-boolean-editor`. `defineEditor` makes your own.
  - An editor takes a `schema` from any library that follows Standard Schema, such as Zod, and shows its message at the cell.
  - Undo and redo with the keyboard, or with `useCellHistory` for buttons.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`8c19218`](https://github.com/LGLabGreg/shadcntable/commit/8c192180c759971e6c61e9f0053baf4917b04323) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Select and copy cells, select runs of rows, and merge cells.
  
  - New item `data-table-cell-selection`. With `cellSelection` in the features and `cellSelectionGrid` passed to `DataGrid`, people select cells by drag or keyboard and copy them to Excel or Google Sheets.
  - `meta.exportValue` sets what a column copies.
  - New item `data-table-spanning`. `spanRows` and `spanColumns` merge cells in `DataTable` and `DataGrid`. `fullFeatures` includes it.
  - A click with Shift on a row's checkbox, or Shift and Space, selects every row since the last one.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`9148294`](https://github.com/LGLabGreg/shadcntable/commit/9148294d7ac1b02dae88d1c188373a5fa9e827fe) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Set, resize and pin columns, and keep the header in view, in both `DataTable` and `DataGrid`.
  
  - New item `data-table-sizing`. With `sizing` in the features, columns have the width in their `size` and grow to fill the table. `DataTableResizeHandle` resizes a column by drag, touch or keyboard, and fits its content on a double-click.
  - New item `data-table-pinning`. `DataTablePinItems` pins a column to either side from its menu, also under a grouped header.
  - `DataTable` has `stickyHeader`: `'table'` for a table with its own height, `'page'` for a page that scrolls.
  - `fullFeatures` includes sizing and pinning, so its columns are 150 pixels wide unless you set `size`. `DataTableFullHeader` has the handle and the pin items.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`c6cbd66`](https://github.com/LGLabGreg/shadcntable/commit/c6cbd66c52d09e68fe6a9f7628dc2856e8381322) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - New item `data-table-grid`, with `DataGrid`. It takes the same `table` as `DataTable`, and adds arrow keys between cells, one Tab stop, screen reader announcements, sticky headers and pinned columns. It renders only the rows in view, so it can hold tens of thousands.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`b749752`](https://github.com/LGLabGreg/shadcntable/commit/b7497529491d7fd4d63e0d52e2218ab0ae28c53d) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Group rows, open them and show totals, in both `DataTable` and `DataGrid`.
  
  - New item `data-table-expanding`. `renderDetail` on `DataTable` and `DataGrid` shows a panel below an open row, and `createExpandColumn` adds the button. `DataTableExpandCell` shows nested data as a tree, and `DataTableExpandAllButton` opens every row.
  - New item `data-table-totals`. `DataTableTotals` shows one or more totals in the `footer` of a column, over all rows or the filtered ones.
  - New item `data-table-grouping`. `DataTableGroupItems` groups by a column from its menu. A group shows its value, its number of rows and its totals.
  - Both tables show a footer when a column has a `footer`. **Check your columns:** a `footer` you set before was ignored, and now appears.
  - `fullFeatures` includes grouping, totals and expanding rows, and `DataTableFullHeader` has the group items. Set `enableGrouping: false` on a column to leave them out.
  - The checkbox of a row with rows inside shows when only some of them are selected.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`8bfb013`](https://github.com/LGLabGreg/shadcntable/commit/8bfb013b3bb12b50af46bfbcc723e86f9a34ee8b) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Share links to a table, save views, remember columns and export rows.
  
  - New item `data-table-url-state`. `useTableUrlState` keeps the filters, sorting, search and page in the URL, for `useDataTable` and `useServerTable`. It uses `nuqs`, which only this item installs.
  - New item `data-table-column-memory`. `useColumnMemory` remembers the widths, order, pinning and visibility of the columns on the device.
  - New item `data-table-views`. `DataTableViews` lets people name, switch between and delete views, on the device or in your own storage.
  - New items `data-table-export` and `data-table-excel`. `DataTableExport` saves the selected, filtered or all rows as CSV or Excel, also from a server. Text can't run as a formula.
  - `useServerTable` takes `state` and its callbacks, to keep the state somewhere else.
  - `defineFilter` takes `parse`, which reads a value back from a link or a saved view.
  - The previous button of `DataTablePagination` leaves a page past the end.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`ee428c2`](https://github.com/LGLabGreg/shadcntable/commit/ee428c2872cba8942b2e9f9a809e8d2bc3851da4) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Move columns and rows, and pin rows, in both `DataTable` and `DataGrid`.
  
  - New item `data-table-column-order`. `DataTableColumnMoveHandle` moves a column by drag, touch or arrow keys, and `DataTableMoveItems` from its menu. Pinned columns stay on their side, and grouped columns in their group.
  - New item `data-table-row-order`. `createRowOrderColumn({ onOrderChange })` adds a handle to each row and gives you the data in its new order. `DataTableRowMoveItems` does the same from a menu.
  - New item `data-table-row-pinning`. `DataTableRowPinItems` keeps a row in view at the top or bottom.
  - `fullFeatures` includes column order and row pinning, and `DataTableFullHeader` has the handle and the move items.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`73ca966`](https://github.com/LGLabGreg/shadcntable/commit/73ca966530b2392d4b297ba613ae01799f456d14) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - A phone layout, row heights, context menus, bulk actions, and every built-in number and date in the language of the page.
  
  - New item `data-table-cards`. `DataTableCards` shows rows as cards on a narrow screen, and your table on a wide one.
  - New item `data-table-filter-drawer`. `DataTableFilterDrawer` opens every filter in a drawer.
  - New item `data-table-density`. Rows can be compact, normal or roomy, in both tables and in saved views. `data-table-full` has it in the View menu.
  - New item `data-table-context-menu`. `DataTableContextMenu` adds your own menu to rows and cells, with a right click, the keyboard or a long press.
  - New item `data-table-bulk-actions`. `DataTableBulkActions` shows a bar with your actions while rows are selected.
  - New item `data-table-calendar`, which the date filter and editor share. Its buttons can be translated.
  - Page numbers, counts, totals and dates follow the `lang` of the page. Strings with a number in them get the number, and English ones write `1,234`.
  - The header menus say "Pin to start" and "Move toward end" instead of left and right, so they are right on pages from right to left too. The names of the strings are the same.
  - `DataTableViewOptions` takes `children`, for more items in its menu.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`f970502`](https://github.com/LGLabGreg/shadcntable/commit/f9705021a5087a05d451b42df2044f3054758848) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Pivot tables, in both `DataTable` and `DataGrid`.
  
  - New item `data-table-pivot`. `usePivotTable` turns the rows of a table into groups, generated columns, subtotals and totals. The result is an ordinary table that sorts, pins, opens and exports.
  - `DataTablePivotPanel` lets people choose the rows, columns and values by drag, with the keyboard or from a menu, and add up a value as a sum, count, average, min or max.
  - Saved views include the pivot fields.
  - `meta.exportFooter` adds a last line to an exported file.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`077be01`](https://github.com/LGLabGreg/shadcntable/commit/077be0125a8608e8926d15a4c4cdd7df0dd187e4) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Edit many cells of a `DataGrid` at once, like in a spreadsheet.
  
  - New item `data-table-range-editing`. With `rangeEditing` in the features and `rangeEditingGrid` passed to `DataGrid`, people paste from Excel and Google Sheets, cut, clear and fill cells. The editor of each column checks the values, and marks the cells that don't fit. One undo takes back the whole step.
  - `onRowsPaste` gets the rows of a paste that is longer than the table.
  - `useCellClipboard` has cut, copy, paste and clear for your own menu.
  - New item `data-table-bulk-edit`: a button that sets one value in every selected cell, or changes numbers by a percentage.
  - New item `data-table-status-bar`: the sum, average and number of the selected cells.
  - With `collectCellChanges`, changes wait in the table until `useUnsavedChanges` saves or discards them together.
  - An editor made with `defineEditor` can read pasted text with `fromText`.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`a7143d2`](https://github.com/LGLabGreg/shadcntable/commit/a7143d23ec0c61b74f37cca721f6a2a1e11c974c) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Load rows from any server, with page numbers, cursors or infinite scroll.
  
  - New item `data-table-server`. `useServerTable` turns the sort, filters, search and page into one typed request, and your server's answer into the options of the table. It needs no database and no library.
  - `DataTable` and `DataGrid` have `error` and `onRetry` for a failed load, and `infiniteScroll` to load more rows near the end.
  - A table without rows has a button to clear the filters, when there are some.
  - `DataTablePagination` works without a total.
  - The number filter waits until people stop typing, like the text filter. The number and boolean filters have a named rule: `between` and `is`.

- [#47](https://github.com/LGLabGreg/shadcntable/pull/47) [`e8f3328`](https://github.com/LGLabGreg/shadcntable/commit/e8f3328b980a15cda05bc034d10c1af44a569a23) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Rebuild on TanStack Table v9 with a composable API.
  
  - `useDataTable` creates the table and accepts every TanStack Table option, so any state can be internal, seeded with `initialState` or controlled. Server-side mode uses `manualPagination`, `manualSorting`, `manualFiltering` and `rowCount`.
  - `DataTable`, `DataTableToolbar` and `DataTablePagination` each take the `table` and are composed by you. They replace the all-in-one `DataTable` props.
  - Columns are typed with `createDataTableColumnHelper`. `meta.label` names a column, and `meta.filter` (was `meta.filterConfig`) configures its filter.
  - Row selection uses `createSelectionColumn()` instead of the `rowSelection` prop.
  - Translations come from `DataTableLocaleProvider`, and strings that include numbers are now functions.
  - Fixes: multi-select filters match whole values, and date ranges include the whole end day. Clicks on buttons and checkboxes inside a row no longer trigger `onRowClick`, and clickable rows work with the keyboard.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`ea97886`](https://github.com/LGLabGreg/shadcntable/commit/ea97886ee36f9b1343bca2b43e0cc631940d1fdb) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Move to shadcn/ui's UI SDK base. shadcntable no longer works with the Radix or Base UI base, so run `shadcn init --base ui-sdk` before you install it.
  
  - `@ui-sdk/core` and `@ui-sdk/react` are now dependencies, at `0.1.0-beta.26`.
  - A new date range applies after you pick its second day, not its first.
  - Clicks inside a popup that is open in a row no longer trigger `onRowClick`.

### Patch Changes

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`66d7a17`](https://github.com/LGLabGreg/shadcntable/commit/66d7a174e9e7e4b49dc903a2c391304f2b378ba3) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - The arrow keys scroll a wide `DataTable` that has no buttons in it, also in browsers that don't do that themselves.

- [#58](https://github.com/LGLabGreg/shadcntable/pull/58) [`fcc97c0`](https://github.com/LGLabGreg/shadcntable/commit/fcc97c025b33673d134111ab02e388df9cf5e1a6) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Fixes from a review of every item.
  
  - `DataGrid` works inside a dialog, sheet, drawer or popover: editing, copy and paste, selecting with the mouse, and buttons in cells.
  - Copying and pasting keeps empty cells. Clearing and filling work after selecting everything from a checkbox cell, and nothing is pasted into cells that can't be selected.
  - Saved views no longer overwrite views that were saved in another tab or by someone else, and a value in the browser's storage that can't be read no longer blocks them.
  - A table goes to its last page when the open page is gone, for example after closing groups or deleting rows.
  - `useServerTable` no longer leaves the page of a link because of the row count of the request before.
  - CSV files also protect from formulas after a `;`, a tab or a line break inside a value, and quote a value with your own separator.
  - Excel files have dates before March 1900 as text. `meta.exportFooter` also works with `fetchRows`, and `exportTable` no longer counts that line.
  - Averages in a pivot table leave out empty text, and a field with the id `total` works.
  - A link can ask for at most 1,000 rows on a page, and a date range that is the wrong way around is put in order.
  - `onRead` of `DataTableAgent` gets the `search` of the table. Spread the question after the `request` of `useServerTable`.

- [#40](https://github.com/LGLabGreg/shadcntable/pull/40) [`97c42b8`](https://github.com/LGLabGreg/shadcntable/commit/97c42b8801f2ec27191117805ca60155b880b458) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Update dependencies; filters no longer stringify non-primitive values, and the multi-select filter trigger now sets `aria-controls`.

## 0.3.0

### Minor Changes

- [#19](https://github.com/LGLabGreg/shadcntable/pull/19) [`2c50c24`](https://github.com/LGLabGreg/shadcntable/commit/2c50c241c840fee465c38febd62af351a87bcd6a) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Add isFetching option

## 0.2.0

### Minor Changes

- [#17](https://github.com/LGLabGreg/shadcntable/pull/17) [`2d80390`](https://github.com/LGLabGreg/shadcntable/commit/2d80390cb6696d8be9bb9af53a849d2485ef9bf3) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Feat: manual pagination

## 0.1.5

### Patch Changes

- [#15](https://github.com/LGLabGreg/shadcntable/pull/15) [`4382d52`](https://github.com/LGLabGreg/shadcntable/commit/4382d52971cc87e79dc462069df16f004c4c8133) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Fix row selection showing without config

## 0.1.4

### Patch Changes

- [#11](https://github.com/LGLabGreg/shadcntable/pull/11) [`c0af20a`](https://github.com/LGLabGreg/shadcntable/commit/c0af20adad4849e45208708bde43bc5290e7186b) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Fix: date range picker filterFn

## 0.1.3

### Patch Changes

- [#6](https://github.com/LGLabGreg/shadcntable/pull/6) [`7f3ae01`](https://github.com/LGLabGreg/shadcntable/commit/7f3ae0118341805f243fbf7bfca8f790f5c91433) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - fix select filter changing from uncontrolled to controlled

## 0.1.2

### Patch Changes

- [#4](https://github.com/LGLabGreg/shadcntable/pull/4) [`eb31b8b`](https://github.com/LGLabGreg/shadcntable/commit/eb31b8bb18e263f0ee15c8a6cc32ea58ad950364) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - Add aria-label for column header buttons. Fix select filter filterFn.

## 0.1.1

### Patch Changes

- [`b43f728`](https://github.com/LGLabGreg/shadcntable/commit/b43f728f219cc89fc88ee71ccc68cc232fd3a889) Thanks [@LGLabGreg](https://github.com/LGLabGreg)! - initial files
