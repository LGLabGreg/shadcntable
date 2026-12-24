'use client'

import { useEffect, useState } from 'react'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type {
  ServerCursorRequest,
  ServerResponse,
} from '@/registry/components/shadcntable/lib/server-request'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { useServerTable } from '@/registry/components/shadcntable/use-server-table'

type Person = { name: string; age: number; born: Date }

const features = dataTableFeatures(filtering)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([columnHelper.accessor('name', { header: 'Name' })])

const LAST = 60

async function fetchPeople({
  cursor,
  pageSize,
}: ServerCursorRequest): Promise<ServerResponse<Person>> {
  const start = Number(cursor)
  const end = Math.min(start + pageSize, LAST)
  const rows = Array.from({ length: end - start }, (_, index) => ({
    name: `Person ${start + index}`,
    age: 30,
    born: new Date(2000, 0, 1),
  }))
  return { rows, nextCursor: end < LAST ? String(end) : null }
}

/** Loads page after page without a library. */
export function Example() {
  const { request, getTableOptions } = useServerTable({ columns, paging: 'cursor' })
  const [response, setResponse] = useState<ServerResponse<Person>>()
  const [cursor, setCursor] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let isCurrent = true
    fetchPeople({ ...request, cursor }).then(
      ({ rows, nextCursor }) => {
        if (!isCurrent) return
        setResponse((last) => ({
          rows: cursor === null ? rows : [...(last?.rows ?? []), ...rows],
          nextCursor,
        }))
      },
      () => isCurrent && setFailed(true),
    )
    return () => {
      isCurrent = false
    }
  }, [request, cursor])

  const next = response?.nextCursor
  const table = useDataTable({
    features,
    columns,
    ...getTableOptions(response, false),
  })

  return (
    <DataTable
      table={table}
      isLoading={!response && !failed}
      error={failed}
      infiniteScroll={{
        hasMore: next != null,
        isLoading: next === cursor && !failed,
        onLoadMore: () => setCursor(next ?? null),
      }}
    />
  )
}
