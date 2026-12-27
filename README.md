# shadcntable

[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE.md)

A shadcn data table and data grid for React, built on [UI SDK](https://ui-sdk.dev) and [TanStack Table v9](https://tanstack.com/table). You install them with the shadcn CLI. The code is copied into your project, so you can change any of it. Every feature is free, and you install only the ones you need.

[Documentation](https://www.shadcntable.com/docs/getting-started/installation) · [Quick start](https://www.shadcntable.com/docs/getting-started/quick-start) · [Live demo](https://www.shadcntable.com)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/table-dark.png">
  <img alt="A table of people with search, sorting, filters, row selection and pagination" src=".github/table-light.png">
</picture>

## Features

- **Find rows.** [Sorting](https://www.shadcntable.com/docs/components/sorting), [search](https://www.shadcntable.com/docs/components/search) that can forgive typing mistakes, [filters](https://www.shadcntable.com/docs/components/filters) for text, options, numbers, dates and yes/no, and a [filter bar](https://www.shadcntable.com/docs/components/filter-bar) with rules such as "is not".
- **Arrange columns and rows.** [Resize](https://www.shadcntable.com/docs/components/column-sizing), [pin](https://www.shadcntable.com/docs/components/column-pinning), [hide](https://www.shadcntable.com/docs/components/column-visibility) and [move](https://www.shadcntable.com/docs/components/column-order) columns. [Move](https://www.shadcntable.com/docs/components/row-order) and [pin](https://www.shadcntable.com/docs/components/row-pinning) rows.
- **Summarize.** [Groups](https://www.shadcntable.com/docs/components/grouping), [totals](https://www.shadcntable.com/docs/components/totals), [trees and detail panels](https://www.shadcntable.com/docs/components/expanding-rows), and [pivot tables](https://www.shadcntable.com/docs/components/pivot-tables).
- **Work like in a spreadsheet.** [Select and copy cells](https://www.shadcntable.com/docs/components/cell-selection), [edit them](https://www.shadcntable.com/docs/components/cell-editing) with undo and redo, and [paste or fill](https://www.shadcntable.com/docs/components/range-editing) many at once.
- **Load from a server.** [One request](https://www.shadcntable.com/docs/guides/server-mode) for any backend, with pages, cursors or infinite scroll.
- **Save and share.** [Links](https://www.shadcntable.com/docs/components/shareable-links) that keep filters and sorting, [saved views](https://www.shadcntable.com/docs/components/saved-views), and [CSV and Excel export](https://www.shadcntable.com/docs/components/export).
- **Let an AI agent help.** The [agent of your app](https://www.shadcntable.com/docs/components/agent) can filter, sort and read the table within limits you set, and people can undo what it did.

There are two components, and both take the same `table`:

| Component   | Use it for                                                                                            |
| ----------- | ----------------------------------------------------------------------------------------------------- |
| `DataTable` | Tables that people read. It is a normal HTML table.                                                   |
| `DataGrid`  | Tables that people work in. Arrow keys move between cells, and long lists draw only the rows in view. |

See the [keys, screen reader messages and what was tested](https://www.shadcntable.com/docs/guides/accessibility), and the [measured speed with 10,000 rows](https://www.shadcntable.com/docs/guides/speed).

## Installation

You need a project with shadcn/ui on its UI SDK base. The components don't type check on the Radix or Base UI base.

```bash
pnpm dlx shadcn@latest init --base ui-sdk
pnpm dlx shadcn@latest add https://shadcntable.com/r/data-table-full.json
```

`data-table-full` has every `DataTable` feature. `DataGrid`, editing, pivot tables, server data, export and some others are separate items. To start small, install `data-table` and add features one by one from the [list of items](https://www.shadcntable.com/docs/getting-started/installation#pick-your-features).

After you install, check that `@ui-sdk/core` and `@ui-sdk/react` have the same exact version in your `package.json`, without a `^`. The [installation guide](https://www.shadcntable.com/docs/getting-started/installation) says why, and has the commands for scripts.

## Usage

```tsx
'use client'

import { DataTable } from '@/components/shadcntable/data-table'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/components/shadcntable/data-table-pagination'
import { type FullFeatures, fullFeatures } from '@/components/shadcntable/features/full'
import { textFilter } from '@/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/components/shadcntable/lib/features'
import { useDataTable } from '@/components/shadcntable/use-data-table'

type User = { id: string; name: string; email: string }

const columnHelper = createDataTableColumnHelper<FullFeatures, User>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Name', filter: textFilter() },
  }),
  columnHelper.accessor('email', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Email' },
  }),
])

export function UsersTable({ users }: { users: User[] }) {
  const table = useDataTable({ features: fullFeatures, columns, data: users })

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table} />
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </div>
  )
}
```

The [quick start](https://www.shadcntable.com/docs/getting-started/quick-start) explains each part and adds row selection.

## Coding agents

The [skill](skills/shadcntable) teaches Claude Code, Codex, Cursor and other agents to install and use shadcntable, and to move an older table to it:

```bash
npx skills add LGLabGreg/shadcntable
```

The docs are also Markdown files, listed in [llms.txt](https://www.shadcntable.com/llms.txt).

## Updating from 0.3

Version 1 changes how you install and set up tables. Follow [moving from 0.3](https://www.shadcntable.com/docs/guides/moving-from-0-3).

## Built with

[TanStack Table](https://tanstack.com/table) v9 handles the data. [UI SDK](https://www.npmjs.com/package/@ui-sdk/react) handles the keyboard, cell selection, editing and the agent. The look comes from [shadcn/ui](https://ui.shadcn.com).

## Contributing

Report bugs and ask for features in the [issues](https://github.com/LGLabGreg/shadcntable/issues). To change the code, read the [contributing guide](CONTRIBUTING.md) first.

## License

[MIT](LICENSE.md)
