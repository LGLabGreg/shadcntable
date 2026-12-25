'use client'

import type { RowData } from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'
import { Bookmark, Check, Trash2 } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

import { cn } from '@/lib/utils'

import { viewsLocale } from './features/views'
import { useLocale } from './lib/locale'
import {
  type SavedTableState,
  applyTableState,
  cleanTableState,
  readTableState,
} from './lib/table-state'
import type { DataTableInstance, WithFeatures } from './lib/types'
import {
  type SavedView,
  type ViewStorage,
  createDeviceStorage,
  getDeviceKey,
} from './lib/view-storage'

// One of them is enough.
type ViewFeatures =
  | WithFeatures<'rowSortingFeature'>
  | WithFeatures<'columnFilteringFeature'>
  | WithFeatures<'globalFilteringFeature'>
  | WithFeatures<'columnGroupingFeature'>
  | WithFeatures<'columnOrderingFeature'>
  | WithFeatures<'columnPinningFeature'>
  | WithFeatures<'columnVisibilityFeature'>
  | WithFeatures<'columnSizingFeature'>

interface DataTableViewsProps<TFeatures extends ViewFeatures, TData extends RowData> {
  table: DataTableInstance<TFeatures, TData>
  /**
   * A name for the table, to keep the views on this device. Or your own storage. It
   * is read once: give the component another `key` to change it.
   */
  storage: string | ViewStorage
  className?: string
}

/**
 * A list of named views. A view has the filters, search, sorting, groups, pivot and
 * columns of the table: the parts it has a feature for.
 */
export function DataTableViews<TFeatures extends ViewFeatures, TData extends RowData>({
  table,
  storage,
  className,
}: DataTableViewsProps<TFeatures, TData>) {
  'use no memo'
  const locale = useLocale(viewsLocale)
  // A new object loads the views again.
  const [source, setSource] = useState(() => ({
    store: typeof storage === 'string' ? createDeviceStorage(storage) : storage,
    deviceKey: typeof storage === 'string' ? getDeviceKey(storage) : undefined,
  }))
  // Not there until they are loaded.
  const [views, setViews] = useState<SavedView[]>()
  const [failed, setFailed] = useState<'load' | 'save'>()
  const [isSaving, setIsSaving] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [name, setName] = useState('')
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    let isCurrent = true
    const load = async () => {
      try {
        const loaded = await source.store.load()
        if (!isCurrent) return
        setViews(loaded)
        setFailed(undefined)
      } catch (error) {
        console.error(error)
        if (isCurrent) setFailed('load')
      }
    }
    void load()
    // Another tab changed the views. Its `key` is `null` when it cleared everything.
    const handleStorage = ({ key }: StorageEvent) => {
      if (source.deviceKey && (key === null || key === source.deviceKey)) void load()
    }
    window.addEventListener('storage', handleStorage)
    return () => {
      isCurrent = false
      window.removeEventListener('storage', handleStorage)
    }
  }, [source])

  const current = readTableState(table)
  const isCurrent = (state: SavedTableState) =>
    JSON.stringify({ ...current, ...cleanTableState(table, state) }) ===
    JSON.stringify(current)
  const active = views?.find(({ state }) => isCurrent(state))

  /** Shows the change at once, and takes it back when it can't be saved. */
  const save = async (
    old: SavedView[],
    change: (views: SavedView[]) => SavedView[],
    message: string,
    onFail?: () => void,
  ) => {
    flushSync(() => {
      setViews(change(old))
      setIsSaving(true)
      setFailed(undefined)
    })
    try {
      // Another tab or person can have changed the views since they were loaded.
      const next = change(await source.store.load())
      await source.store.save(next)
      setViews(next)
      announce(message)
    } catch (error) {
      console.error(error)
      setViews(old)
      setFailed('save')
      onFail?.()
    }
    setIsSaving(false)
  }

  const apply = (label: string, state: SavedTableState) => {
    applyTableState(table, state)
    announce(locale.applied(label))
    setIsOpen(false)
  }

  const trimmedName = name.trim()
  const isReplacing = !!views?.some((view) => view.name === trimmedName)
  const add = (event: FormEvent) => {
    event.preventDefault()
    if (!views || isSaving || trimmedName === '') return
    const view = { name: trimmedName, state: current }
    void save(
      views,
      (list) =>
        list.some((old) => old.name === trimmedName)
          ? list.map((old) => (old.name === trimmedName ? view : old))
          : [...list, view],
      locale.saved(trimmedName),
      () => setName(trimmedName),
    )
    setName('')
  }

  const remove = (index: number) => {
    if (!views || isSaving) return
    const { name: deleted } = views[index]
    void save(
      views,
      (list) => list.filter((view) => view.name !== deleted),
      locale.deleted(deleted),
    )
    // Its button is gone, so focus goes to the view that took its place, or the last.
    const buttons = listRef.current?.querySelectorAll<HTMLElement>('[data-view]') ?? []
    buttons[Math.min(index + 1, buttons.length - 1)]?.focus()
  }

  const items = [
    { name: locale.defaultView, state: cleanTableState(table, table.initialState) },
    ...(views ?? []),
  ]
  const activeIndex = active ? items.indexOf(active) : isCurrent(items[0].state) ? 0 : -1

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open)
        if (open && failed === 'load') setSource({ ...source })
      }}
    >
      <PopoverTrigger
        render={
          <Button
            variant='outline'
            size='sm'
            className={cn('pointer-coarse:h-10', className)}
          />
        }
      >
        <Bookmark />
        <span className='max-w-40 truncate'>{active?.name ?? locale.views}</span>
      </PopoverTrigger>
      <PopoverContent align='end' aria-label={locale.views} className='w-72 gap-3 p-2'>
        <ul ref={listRef} className='max-h-64 overflow-y-auto'>
          {items.map((view, index) => (
            <li
              key={index === 0 ? '' : `view:${view.name}`}
              className='flex items-center gap-1'
            >
              <Button
                data-view
                variant='ghost'
                size='sm'
                aria-current={index === activeIndex || undefined}
                className='min-w-0 flex-1 justify-start pointer-coarse:h-10'
                onClick={() => apply(view.name, view.state)}
              >
                <Check className={cn(index !== activeIndex && 'invisible')} />
                <span className='truncate'>{view.name}</span>
              </Button>
              {index > 0 && (
                <Button
                  variant='ghost'
                  size='icon-sm'
                  aria-label={locale.deleteView(view.name)}
                  className='text-muted-foreground pointer-coarse:size-10'
                  onClick={() => remove(index - 1)}
                >
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ul>
        {!views && !failed && (
          <p className='px-2 text-sm text-muted-foreground'>{locale.loading}</p>
        )}
        {failed && (
          <p role='alert' className='px-2 text-sm text-destructive'>
            {failed === 'load' ? locale.loadFailed : locale.saveFailed}
          </p>
        )}
        {views && (
          <form onSubmit={add} className='flex gap-2 border-t pt-2'>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={locale.name}
              aria-label={locale.name}
              className='h-8 pointer-coarse:h-10'
            />
            <Button
              type='submit'
              size='sm'
              variant='secondary'
              aria-busy={isSaving}
              className='pointer-coarse:h-10'
            >
              {isReplacing ? locale.replace : locale.save}
            </Button>
          </form>
        )}
      </PopoverContent>
    </Popover>
  )
}
