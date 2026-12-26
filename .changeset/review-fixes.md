---
'shadcntable': patch
---

Fixes from a review of every item.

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
