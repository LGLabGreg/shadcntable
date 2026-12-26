'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'
import { Download } from 'lucide-react'
import { Fragment, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { cn } from '@/lib/utils'

import { exportLocale } from './features/export'
import {
  type ExportFormat,
  type ExportOptions,
  type ExportRows,
  csvFormat,
  exportTable,
  getServerOptions,
  isTableFiltered,
} from './lib/export'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableInstance, WithFeatures } from './lib/types'

interface DataTableExportProps<
  TFeatures extends TableFeatures,
  TData extends RowData,
> extends Pick<ExportOptions<TData>, 'fileName' | 'fetchRows'> {
  table: DataTableInstance<TFeatures, TData>
  /** The files to choose from. Defaults to CSV. */
  formats?: ExportFormat[]
  className?: string
}

type SelectionTable = DataTableInstance<WithFeatures<'rowSelectionFeature'>, RowData>

const CSV_ONLY = [csvFormat]

/** A menu that saves the selected, filtered or all rows as a file. */
export function DataTableExport<TFeatures extends TableFeatures, TData extends RowData>({
  table,
  formats = CSV_ONLY,
  className,
  ...options
}: DataTableExportProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(exportLocale)
  const [status, setStatus] = useState<'idle' | 'exporting' | 'failed'>('idle')

  const { manualPagination: isPage, rowCount } = getServerOptions(table)
  const canFetch = isPage && !!options.fetchRows
  const isFiltered = isTableFiltered(table)
  const { getFilteredSelectedRowModel } = narrowFeatures<Partial<SelectionTable>>(table)
  const { rowSelection = {} } = narrowFeatures<Partial<SelectionTable['state']>>(
    table.state,
  )
  const selected = canFetch
    ? Object.values(rowSelection).filter(Boolean).length
    : (getFilteredSelectedRowModel?.call(table).flatRows.length ?? 0)
  const filtered = canFetch ? rowCount : table.getFilteredRowModel().flatRows.length
  const total = canFetch ? undefined : table.getCoreRowModel().flatRows.length

  const choices: Array<{ rows: ExportRows; label: string }> = []
  if (selected > 0)
    choices.push({ rows: 'selected', label: locale.selectedRows(selected) })
  if (isPage && !canFetch)
    choices.push({ rows: 'filtered', label: locale.loadedRows(filtered) })
  else if (isFiltered)
    choices.push(
      { rows: 'filtered', label: locale.filteredRows(filtered) },
      { rows: 'all', label: locale.allRows(total) },
    )
  else choices.push({ rows: 'all', label: locale.allRows(filtered) })

  const save = async (format: ExportFormat, rows: ExportRows) => {
    setStatus('exporting')
    try {
      announce(locale.exported(await exportTable(table, { ...options, format, rows })))
      setStatus('idle')
    } catch (error) {
      console.error(error)
      setStatus('failed')
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant='outline'
              size='sm'
              aria-busy={status === 'exporting'}
              className={cn('pointer-coarse:h-10', className)}
            />
          }
        >
          <Download className={status === 'exporting' ? 'animate-pulse' : undefined} />
          {locale.export}
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-56'>
          {formats.map((format, index) => (
            <Fragment key={format.extension}>
              {index > 0 && <DropdownMenuSeparator />}
              <DropdownMenuGroup>
                <DropdownMenuLabel>{format.name}</DropdownMenuLabel>
                {choices.map(({ rows, label }) => (
                  <DropdownMenuItem
                    key={rows}
                    disabled={status === 'exporting'}
                    className='pointer-coarse:py-2.5'
                    onSelect={() => void save(format, rows)}
                  >
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </Fragment>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {status === 'failed' && (
        <p role='alert' className='text-sm text-destructive'>
          {locale.failed}
        </p>
      )}
    </>
  )
}
