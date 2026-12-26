---
'shadcntable': minor
---

Let the AI agent of your app work with a table, within limits you set.

- New item `data-table-agent`. Put `DataTableAgent` around a `DataTable` or `DataGrid`, and an agent of UI SDK can filter, search, sort, group, select, read rows and change the columns. `can`, `columns` and `hiddenColumns` say what it may do and see.
- A bar shows what the agent changed. One click takes its whole turn back, and keeps what a person changed since.
- An agent gets short answers about all rows: counts, totals, groups or at most 50 rows. `onRead` answers from your server.
- New item `data-table-agent-editing`. With `agentEditing`, an agent changes cells of a `DataGrid` through the same checks as a person, and the cells get a mark. It can't edit without it.
- A filter made with `defineFilter` can tell an agent the form of its value with `jsonHint`.
- `DataGrid` no longer offers its internal methods to an agent of UI SDK.
