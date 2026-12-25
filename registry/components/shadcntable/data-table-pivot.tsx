'use client'

import type { RowData } from '@tanstack/react-table'
import type { TransferLists, TransferMessage } from '@ui-sdk/core'
import { createParts, usePart, usePrimitive } from '@ui-sdk/react/primitive'
import { Ellipsis, GripVertical } from 'lucide-react'
import { useId, useMemo } from 'react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { cn } from '@/lib/utils'

import { totalsLocale } from './data-table-totals'
import {
  type PivotFeatures,
  type PivotField,
  type PivotFunction,
  type PivotState,
  type PivotValue,
  pivotLocale,
} from './features/pivot'
import { narrowFeatures } from './lib/features'
import { fieldLists } from './lib/field-lists'
import { useLocale } from './lib/locale'
import type { DataTableInstance } from './lib/types'

const { List, Item, Handle } = createParts(fieldLists, {
  list: 'div',
  item: 'li',
  handle: 'button',
})

const LISTS = ['fields', 'rows', 'columns', 'values'] as const
const TOUCH_ITEM = 'pointer-coarse:py-2.5'

interface PanelItem {
  field: PivotField
  /** How to add the field up, in the list of values. */
  fn: PivotFunction
}

/** The keys of the fields in each list, and what each key stands for. */
function getItems(pivot: PivotState, fields: PivotField[]) {
  const items = new Map<string, PanelItem>()
  const add = (id: string, fn?: PivotFunction) => {
    const field = fields.find((field) => field.id === id)
    if (!field) return []
    // Code can use a field several times, for example for its sum and its average.
    let key = id
    for (let count = 2; items.has(key); count++) key = `${id}#${count}`
    items.set(key, { field, fn: fn ?? field.functions[0] })
    return [key]
  }
  const lists: TransferLists = {
    fields: [],
    rows: pivot.rows.flatMap((id) => add(id)),
    columns: pivot.columns.flatMap((id) => add(id)),
    values: pivot.values.flatMap(({ field, fn }) => add(field, fn)),
  }
  lists.fields = fields.flatMap(({ id }) => (items.has(id) ? [] : add(id)))
  return { items, lists }
}

interface DataTablePivotPanelProps<
  TFeatures extends PivotFeatures,
  TData extends RowData,
> {
  /** The table with your data, not the one from `usePivotTable`. */
  table: DataTableInstance<TFeatures, TData>
  className?: string
}

/**
 * Lets people choose the rows, columns and values of a pivot table, by drag, with the
 * keyboard or from a menu.
 */
export function DataTablePivotPanel<
  TFeatures extends PivotFeatures,
  TData extends RowData,
>({ table: tableProp, className }: DataTablePivotPanelProps<TFeatures, TData>) {
  'use no memo'
  const table = narrowFeatures<DataTableInstance<PivotFeatures, RowData>>(tableProp)
  const locale = useLocale(pivotLocale)
  const functions = useLocale(totalsLocale)
  const id = useId()

  const fields = table.getPivotFields()
  const { pivot, hiddenColumns } = table.getPivotModel()
  const { items, lists } = useMemo(() => getItems(pivot, fields), [pivot, fields])

  const save = (next: TransferLists) => {
    const toFields = (keys: string[]) =>
      keys.flatMap((key) => items.get(key)?.field.id ?? [])
    table.setPivot({
      rows: toFields(next.rows),
      columns: toFields(next.columns),
      values: next.values.flatMap((key): PivotValue[] => {
        const item = items.get(key)
        return item ? [{ field: item.field.id, fn: item.fn }] : []
      }),
    })
  }
  const setFunction = (key: string, fn: PivotFunction) =>
    table.setPivot({
      ...pivot,
      values: pivot.values.map((value, index) =>
        lists.values[index] === key ? { ...value, fn } : value,
      ),
    })

  const moveFromMenu = ({ target }: Event, key: string, to: string) => {
    // The menu goes away with the list it is in. The field keeps the focus, and it
    // needs to have it before it moves.
    if (target instanceof Element) target.closest('li')?.querySelector('button')?.focus()
    panel.api.transfer.move(key, to, lists[to].length)
  }

  const getMessage = ({ type, label, list, position, total }: TransferMessage) => {
    if (type === 'grab') return locale.pickedUp(label, list, position, total)
    if (type === 'move') return locale.moved(label, list, position, total)
    // The fields that aren't used keep their own order.
    return type === 'cancel' || list === locale.fields
      ? locale.putBack(label, list)
      : locale.dropped(label, list, position, total)
  }

  const getListLabel = (list: string) =>
    locale[LISTS.find((name) => name === list) ?? 'fields']

  const panel = usePrimitive(fieldLists, {
    lists,
    onListsChange: save,
    label: (key) => items.get(key)?.field.title ?? key,
    listLabel: getListLabel,
    message: getMessage,
    sortedList: 'fields',
  })

  const renderItem = (key: string, list: (typeof LISTS)[number]) => {
    const item = items.get(key)
    if (!item) return null
    const { field, fn } = item
    const label =
      list === 'values' ? locale.valueTitle(functions[fn], field.title) : field.title
    return (
      <Item
        key={key}
        value={key}
        className='flex items-center rounded-md border bg-background text-sm shadow-xs data-dragging:border-dashed data-dragging:opacity-50 data-moving:border-ring data-moving:ring-3 data-moving:ring-ring/50'
      >
        <Handle
          value={key}
          data-pivot-field={field.id}
          aria-describedby={`${id}help`}
          className='flex min-w-0 flex-1 cursor-grab items-center rounded-md text-start focus-visible:outline-2 focus-visible:outline-ring in-data-moving:outline-none'
        >
          {/* A swipe over the rest still scrolls the page. */}
          <span className='touch-none self-stretch px-1.5 text-muted-foreground pointer-coarse:px-3'>
            <GripVertical aria-hidden className='h-full w-4' />
          </span>
          <span className='truncate py-1.5 pointer-coarse:py-2.5'>{label}</span>
        </Handle>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant='ghost'
                size='icon-xs'
                aria-label={locale.options(field.title)}
                className='me-1 text-muted-foreground pointer-coarse:size-10'
              />
            }
          >
            <Ellipsis />
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end' className='w-auto'>
            {list === 'values' && field.functions.length > 1 && (
              <>
                <DropdownMenuGroup>
                  <DropdownMenuRadioGroup
                    value={fn}
                    onValueChange={(value) => setFunction(key, value as PivotFunction)}
                  >
                    {field.functions.map((name) => (
                      <DropdownMenuRadioItem
                        key={name}
                        value={name}
                        className={TOUCH_ITEM}
                      >
                        {functions[name]}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
              </>
            )}
            {[...LISTS.slice(1), LISTS[0]]
              .filter((to) => to !== list)
              .map((to) => (
                <DropdownMenuItem
                  key={to}
                  className={TOUCH_ITEM}
                  onSelect={(event) => moveFromMenu(event, key, to)}
                >
                  {to === 'fields' ? locale.remove : locale.moveTo(locale[to])}
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </Item>
    )
  }

  return usePart(
    panel,
    'root',
    {},
    {
      className: cn('@container space-y-2', className),
      children: ({ lists }) => (
        <>
          <p id={`${id}help`} hidden>
            {locale.help}
          </p>
          <div className='grid gap-2 @md:grid-cols-2 @3xl:grid-cols-4'>
            {LISTS.map((list) => (
              <List
                key={list}
                value={list}
                aria-label={locale[list]}
                className='flex min-h-24 flex-col gap-1.5 rounded-lg border bg-muted/30 p-2'
              >
                <div
                  aria-hidden
                  className='px-1 text-xs font-medium text-muted-foreground'
                >
                  {locale[list]}
                </div>
                {lists[list].length > 0 ? (
                  <ul className='space-y-1.5'>
                    {lists[list].map((key) => renderItem(key, list))}
                  </ul>
                ) : (
                  <p className='m-auto text-xs text-muted-foreground'>{locale.empty}</p>
                )}
              </List>
            ))}
          </div>
          <p role='status' className='text-sm text-muted-foreground empty:hidden'>
            {hiddenColumns > 0 && locale.hiddenColumns(hiddenColumns)}
          </p>
        </>
      ),
    },
  )
}
