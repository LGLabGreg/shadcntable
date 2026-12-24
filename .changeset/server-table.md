---
'shadcntable': minor
---

Load rows from any server, with page numbers, cursors or infinite scroll.

- New item `data-table-server`. `useServerTable` turns the sort, filters, search and page into one typed request, and your server's answer into the options of the table. It needs no database and no library.
- `DataTable` and `DataGrid` have `error` and `onRetry` for a failed load, and `infiniteScroll` to load more rows near the end.
- A table without rows has a button to clear the filters, when there are some.
- `DataTablePagination` works without a total.
- The number filter waits until people stop typing, like the text filter. The number and boolean filters have a named rule: `between` and `is`.
