---
'shadcntable': major
---

Install each feature on its own. `data-table` is now only the base table. Install `data-table-full` to get everything, or add the features you need, such as `data-table-sorting` or `data-table-pagination`.

- `useDataTable` needs `features`, made with `dataTableFeatures(sorting, pagination)`. The options of tables and columns are typed from it, and a component without its feature is a type error. `fullFeatures` has them all.
- `createDataTableColumnHelper` and `createSelectionColumn` take the features as their first type: `createDataTableColumnHelper<typeof features, Person>()`.
- `meta.filter` takes the result of a function: `textFilter()`, `selectFilter()`, `multiSelectFilter()`, `numberRangeFilter()`, `dateRangeFilter()`, or your own from `defineFilter()`. The `custom` variant is gone.
- The header and toolbar with every feature are now `DataTableFullHeader` and `DataTableFullToolbar`. `DataTableColumnHeader` takes its menu items as children, and `DataTableToolbar` only lays out its children.
- `DataTableViewOptions` moved to `data-table-visibility.tsx`.
- Translations are split by feature: `<DataTableLocaleProvider sections={[paginationLocale.with({ ... })]}>`, from `data-table-locale-provider.tsx`.
- `sortFn` and `filterFn` accept only the names that automatic sorting and filtering use. Add others with `dataTableFeatures(sorting, { sortFns: { ... } })`.
- New: `DataTableSortHeader` sorts with one click and no menu. Sorted columns set `aria-sort`.
