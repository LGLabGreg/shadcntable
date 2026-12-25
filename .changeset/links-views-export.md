---
'shadcntable': minor
---

Share links to a table, save views, remember columns and export rows.

- New item `data-table-url-state`. `useTableUrlState` keeps the filters, sorting, search and page in the URL, for `useDataTable` and `useServerTable`. It uses `nuqs`, which only this item installs.
- New item `data-table-column-memory`. `useColumnMemory` remembers the widths, order, pinning and visibility of the columns on the device.
- New item `data-table-views`. `DataTableViews` lets people name, switch between and delete views, on the device or in your own storage.
- New items `data-table-export` and `data-table-excel`. `DataTableExport` saves the selected, filtered or all rows as CSV or Excel, also from a server. Text can't run as a formula.
- `useServerTable` takes `state` and its callbacks, to keep the state somewhere else.
- `defineFilter` takes `parse`, which reads a value back from a link or a saved view.
- The previous button of `DataTablePagination` leaves a page past the end.
