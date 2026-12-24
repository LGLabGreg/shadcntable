'use client'

import type { RowData } from '@tanstack/react-table'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import type { ComponentProps } from 'react'

import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { cn } from '@/lib/utils'

import { paginationLocale } from './features/pagination'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableInstance, WithFeatures } from './lib/types'

type PaginationFeatures = WithFeatures<'rowPaginationFeature'>
type SelectionFeatures = WithFeatures<'rowSelectionFeature'>

// The id of the column made by `createSelectionColumn`.
const SELECTION_COLUMN_ID = 'select'

interface DataTablePaginationProps<
  TFeatures extends PaginationFeatures,
  TData extends RowData,
> extends ComponentProps<'div'> {
  table: DataTableInstance<TFeatures, TData>
  pageSizeOptions?: number[]
  /**
   * Shows how many rows are selected. Defaults to `true` when the table has the
   * column from `createSelectionColumn`. Needs the `selection` feature.
   */
  showSelectedCount?: boolean
}

/** Page navigation and page size. */
export function DataTablePagination<
  TFeatures extends PaginationFeatures,
  TData extends RowData,
>({
  pageSizeOptions = [10, 20, 30, 40, 50],
  showSelectedCount,
  className,
  table: tableProp,
  ...props
}: DataTablePaginationProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(paginationLocale)
  const table = narrowFeatures<DataTableInstance<PaginationFeatures, TData>>(tableProp)
  const { pageIndex, pageSize } = table.state.pagination
  const pageCount = table.getPageCount()
  const isUnknown = pageCount === -1

  const showCount =
    showSelectedCount ??
    table.getAllLeafColumns().some((column) => column.id === SELECTION_COLUMN_ID)
  // Undefined when the table has no selection feature.
  const selectedRows =
    narrowFeatures<Partial<DataTableInstance<SelectionFeatures, TData>>>(
      table,
    ).getFilteredSelectedRowModel?.().rows

  return (
    <div
      className={cn('flex flex-wrap items-center justify-between gap-4 px-2', className)}
      {...props}
    >
      <div className='flex-1 text-sm text-muted-foreground'>
        {showCount &&
          selectedRows &&
          locale.rowsSelected(
            selectedRows.length,
            table.getFilteredRowModel().rows.length,
          )}
      </div>
      <div className='flex flex-wrap items-center gap-4 lg:gap-8'>
        <div className='flex items-center gap-2'>
          <p className='text-sm font-medium'>{locale.rowsPerPage}</p>
          <Select
            items={pageSizeOptions.map(String)}
            value={String(pageSize)}
            onValueChange={(value) => table.setPageSize(Number(value))}
          >
            <SelectTrigger size='sm' className='w-[72px]' aria-label={locale.rowsPerPage}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent side='top'>
              {pageSizeOptions.map((option) => (
                <SelectItem key={option} value={String(option)}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='text-sm font-medium'>
          {isUnknown
            ? locale.page(pageIndex + 1)
            : locale.pageOf(pageIndex + 1, Math.max(pageCount, 1))}
        </div>
        <div className='flex items-center gap-2'>
          <Button
            variant='outline'
            size='icon'
            className='hidden size-8 lg:flex'
            onClick={() => table.firstPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label={locale.goToFirstPage}
          >
            <ChevronsLeft />
          </Button>
          <Button
            variant='outline'
            size='icon'
            className='size-8'
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label={locale.goToPreviousPage}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant='outline'
            size='icon'
            className='size-8'
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label={locale.goToNextPage}
          >
            <ChevronRight />
          </Button>
          <Button
            variant='outline'
            size='icon'
            // Keeps its place, because the end can become known.
            className={cn('hidden size-8 lg:flex', isUnknown && 'invisible')}
            onClick={() => table.lastPage()}
            disabled={!table.getCanLastPage()}
            aria-label={locale.goToLastPage}
          >
            <ChevronsRight />
          </Button>
        </div>
      </div>
    </div>
  )
}
