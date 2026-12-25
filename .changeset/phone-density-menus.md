---
'shadcntable': minor
---

A phone layout, row heights, context menus, bulk actions, and every built-in number and date in the language of the page.

- New item `data-table-cards`. `DataTableCards` shows rows as cards on a narrow screen, and your table on a wide one.
- New item `data-table-filter-drawer`. `DataTableFilterDrawer` opens every filter in a drawer.
- New item `data-table-density`. Rows can be compact, normal or roomy, in both tables and in saved views. `data-table-full` has it in the View menu.
- New item `data-table-context-menu`. `DataTableContextMenu` adds your own menu to rows and cells, with a right click, the keyboard or a long press.
- New item `data-table-bulk-actions`. `DataTableBulkActions` shows a bar with your actions while rows are selected.
- New item `data-table-calendar`, which the date filter and editor share. Its buttons can be translated.
- Page numbers, counts, totals and dates follow the `lang` of the page. Strings with a number in them get the number, and English ones write `1,234`.
- The header menus say "Pin to start" and "Move toward end" instead of left and right, so they are right on pages from right to left too. The names of the strings are the same.
- `DataTableViewOptions` takes `children`, for more items in its menu.
