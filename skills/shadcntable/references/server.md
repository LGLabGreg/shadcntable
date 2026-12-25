# Rows from a server

Item: `data-table-server`. `useServerTable` turns the sort, filters, search and page into one `request`. You fetch, and `getTableOptions` turns the response into options for `useDataTable`. It works with any fetch code and any backend.

```bash
npx shadcn@latest add --yes https://shadcntable.com/r/data-table-full.json https://shadcntable.com/r/data-table-server.json
```

The request is plain JSON, and stays the same object until something in it changes. So it works as a query key and in the dependencies of an effect:

```json
{
  "sort": [{ "id": "createdAt", "desc": true }],
  "filters": [
    { "id": "name", "rule": "contains", "value": "ada" },
    { "id": "status", "rule": "anyOf", "value": ["active", "invited"] }
  ],
  "search": "",
  "page": 1,
  "pageSize": 10
}
```

- `page` starts at **1**, and goes back to 1 when the sort, filters, search or page size change.
- Every filter has a `rule`, also the default one. `items.md` lists them.
- A number range is `[min, max]`, with `null` for an open end. A date range is `{ from, to }` with ISO strings, and an open end is left out.
- Search, text and number filters wait until people stop typing.

The response is `{ rows, rowCount?, nextCursor? }`.

## With fetch

```tsx
'use client'

import { useEffect, useState } from 'react'

import { DataTable } from '@/components/shadcntable/data-table'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/components/shadcntable/data-table-pagination'
import { type FullFeatures, fullFeatures } from '@/components/shadcntable/features/full'
import { textFilter } from '@/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/components/shadcntable/lib/features'
import type {
  ServerPageRequest,
  ServerResponse,
} from '@/components/shadcntable/lib/server-request'
import { useDataTable } from '@/components/shadcntable/use-data-table'
import { useServerTable } from '@/components/shadcntable/use-server-table'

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

async function fetchUsers(request: ServerPageRequest): Promise<ServerResponse<User>> {
  const response = await fetch('/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })
  if (!response.ok) throw new Error('Could not load the users')
  return response.json()
}

export function UsersTable() {
  const { request, getTableOptions } = useServerTable({
    columns,
    initialState: { sorting: [{ id: 'name', desc: false }], pageSize: 20 },
  })
  const [response, setResponse] = useState<ServerResponse<User>>()
  const [answered, setAnswered] = useState<{
    request: ServerPageRequest
    failed: boolean
  }>()

  // A retry changes it, so the effect asks again and drops the older answer.
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // Drops an answer that arrives after a newer request.
    let isCurrent = true
    fetchUsers(request).then(
      (users) => {
        if (!isCurrent) return
        setResponse(users)
        setAnswered({ request, failed: false })
      },
      () => isCurrent && setAnswered({ request, failed: true }),
    )
    return () => {
      isCurrent = false
    }
  }, [request, attempt])

  const isFetching = answered?.request !== request
  const table = useDataTable({
    features: fullFeatures,
    columns,
    getRowId: (user) => user.id,
    ...getTableOptions(response),
  })

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table} />
      <DataTable
        table={table}
        isLoading={!response && isFetching}
        isFetching={isFetching}
        error={!isFetching && answered.failed}
        onRetry={() => {
          setAnswered(undefined)
          setAttempt((count) => count + 1)
        }}
      />
      <DataTablePagination table={table} />
    </div>
  )
}
```

- `getTableOptions` returns `data`, `state`, the callbacks, `rowCount` and the `manual…` options. Don't pass those yourself.
- The sort and page size to start with go in the `initialState` of `useServerTable`, not of `useDataTable`. There, `pageSize` isn't inside `pagination`.
- Leave out `rowCount` when counting is slow. The pagination then has no total.

## With TanStack Query

It replaces the two states and the effect:

```tsx
import { keepPreviousData, useQuery } from '@tanstack/react-query'

const query = useQuery({
  queryKey: ['users', request],
  queryFn: () => fetchUsers(request),
  placeholderData: keepPreviousData,
})
const table = useDataTable({
  features: fullFeatures,
  columns,
  getRowId: (user) => user.id,
  ...getTableOptions(query.data, query.isPlaceholderData),
})

return (
  <DataTable
    table={table}
    isLoading={query.isLoading}
    isFetching={query.isFetching}
    error={query.isError}
    onRetry={query.refetch}
  />
)
```

## Cursors and infinite scroll

`useServerTable({ columns, paging: 'cursor' })` has a `cursor` in the request (`null` first) in place of `page`, typed `ServerCursorRequest`. Return `nextCursor` from the server, and pass `false`, or `query.isPlaceholderData`, as the second argument of `getTableOptions`.

For infinite scroll, pass `infiniteScroll={{ hasMore, isLoading, error, onLoadMore }}` to `DataTable` or `DataGrid`, give it a height, and leave out `DataTablePagination`. The full example is in `https://shadcntable.com/docs/examples/server-side.md`.

## On the server

Anyone can send a request. Check it with a schema: allow only the column ids and rules you know, and limit `pageSize`. Add the row id as the last sort, or a page can repeat rows with equal values. The page above has Zod, Drizzle, Prisma and Supabase code.

## What the table can't do alone

It has only the loaded rows. `getSelectedRowModel()` has the selected rows of this page; `Object.keys(table.store.get().rowSelection)` has all selected ids. Totals, groups and pivot tables add up this page. Export needs `fetchRows` for the rest, see `saving.md`.
