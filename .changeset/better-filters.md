---
'shadcntable': minor
---

Filters with counts and rules, a filter bar, and search that forgives typing mistakes.

- New item `data-table-faceting`. Select and multi-select filters show how many rows match each option, and number filters the lowest and highest value. The numbers can come from your server, in `meta.facets`. `options` is optional with it.
- New item `data-table-filter-bar`. `DataTableFilterBar` lists the active filters, each with a rule such as "is not" or "is before", and adds more.
- New item `data-table-fuzzy-search`. Use `fuzzySearch` instead of `search` to forgive small typing mistakes and show the best match first.
- New item `data-table-boolean-filter`, a yes/no filter.
- `defineFilter` takes `rules` instead of a `filterFn`, and a `summary` for the filter bar. Saved filter values keep working.
- "Add to sort" in the header menu sorts by several columns, and the headers show their place.
- Every filter input has a label with the name of its column. The label of the number inputs is now "Min Price" instead of "Min".
- `fullFeatures` includes faceting, and `fuzzySearch` instead of `search`.
