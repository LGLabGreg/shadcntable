'use client'

import type { RowData, TableFeatures } from '@tanstack/react-table'
import { announce, definePrimitive } from '@ui-sdk/core'
import { usePart, usePrimitive } from '@ui-sdk/react/primitive'
import { CheckIcon, Undo2Icon } from 'lucide-react'
import {
  type ComponentProps,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

import { cn } from '@/lib/utils'

import { agentLocale } from './features/agent'
import {
  AGENT_ACTIONS,
  type AgentOptions,
  type AgentState,
  createTableAgent,
} from './lib/agent'
import type { AgentChanges, AgentEditing, ViewPart } from './lib/agent-turn'
import { getColumnTitle, narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableInstance } from './lib/types'

/** What `createAgent` of UI SDK finds on the page. */
const tableAgent = definePrimitive({
  name: 'data-table-agent',
  state: (): AgentState => ({ columns: [], view: {}, help: {}, pending: false }),
  // UI SDK shows an agent the state that has a name here.
  controlled: ['columns', 'view', 'help', 'answer'],
  api: ({ store }) => createTableAgent(store),
  slots: (slot) => ({ root: slot({ role: 'group' }) }),
  agent: { actions: AGENT_ACTIONS },
})

// Several steps in a row are heard as one.
const ANNOUNCE_DELAY = 500

const PART_NAMES: Record<ViewPart, keyof (typeof agentLocale)['defaults']> = {
  columnFilters: 'filters',
  globalFilter: 'search',
  sorting: 'sorting',
  grouping: 'groups',
  columnVisibility: 'columns',
  columnOrder: 'columns',
  columnPinning: 'columns',
  columnSizing: 'columns',
  rowSelection: 'selectedRows',
}

/** Keeps the bar for selected rows above this one, which can take several lines. */
function measureBar(bar: HTMLElement | null) {
  const root = bar?.closest<HTMLElement>('[data-slot=data-table-agent]')
  if (!bar || !root) return undefined
  const observer = new ResizeObserver(() =>
    root.style.setProperty('--agent-bar-space', `${bar.offsetHeight + 24}px`),
  )
  observer.observe(bar)
  return () => observer.disconnect()
}

/** What changed, such as "Filters: Status". */
function getSummary(
  table: object,
  { cells, view }: AgentChanges,
  locale: (typeof agentLocale)['defaults'],
) {
  const { getColumn } = narrowFeatures<{ getColumn: (id: string) => object }>(table)
  const names = view.map(({ part, columnIds }) => {
    const text = locale[PART_NAMES[part]]
    if (typeof text === 'string') return text
    const titles = columnIds.map((id) => getColumnTitle(getColumn.call(table, id)))
    return (text as (titles: string[]) => string)(titles)
  })
  return [...new Set(names), ...(cells.length > 0 ? [locale.cells(cells.length)] : [])]
}

interface DataTableAgentProps<TFeatures extends TableFeatures, TData extends RowData>
  extends Omit<ComponentProps<'div'>, 'aria-label'>, AgentOptions {
  table: DataTableInstance<TFeatures, TData>
  /** Lets an agent change cells, with `agentEditing`. It can't without it. */
  editing?: AgentEditing<NoInfer<TFeatures>>
  /** What an agent calls the table. A screen reader reads it too. */
  'aria-label': string
}

/**
 * Lets the agent of your app work with the table inside it: what you allow, in the
 * columns you allow. A bar shows what it changed, and takes it back in one click.
 */
export function DataTableAgent<TFeatures extends TableFeatures, TData extends RowData>({
  table,
  can,
  columns,
  hiddenColumns,
  onRead,
  editing,
  turn,
  children,
  className,
  ...props
}: DataTableAgentProps<TFeatures, TData>) {
  'use no memo'
  const ref = useRef<HTMLDivElement>(null)
  const locale = useLocale(agentLocale)
  const agent = usePrimitive(tableAgent, {})
  const { api } = agent
  const editor = editing && narrowFeatures<AgentEditing>(editing)
  // The table changes without a new object, so this runs after every render.
  useLayoutEffect(() => {
    api.setSource({ table, can, columns, hiddenColumns, onRead, editing: editor, turn })
  })

  const subscribe = useCallback(
    (listener: () => void) => {
      const stops = [api.turn.subscribe(listener), editor?.subscribe(table, listener)]
      return () => {
        stops.forEach((stop) => stop?.())
      }
    },
    [api, editor, table],
  )
  const getVersion = () => `${api.turn.version()} ${editor?.version(table)}`
  useSyncExternalStore(subscribe, getVersion, getVersion)
  const summary = getSummary(table, api.turn.getChanges(table, editor), locale)

  const message = summary.length > 0 ? [locale.changedByAgent, ...summary].join(', ') : ''
  useEffect(() => {
    if (!message) return undefined
    const timer = setTimeout(() => announce(message), ANNOUNCE_DELAY)
    return () => clearTimeout(timer)
  }, [message])

  const finish = (said: string) => {
    // The button is gone, and focus with it.
    ref.current?.focus({ preventScroll: true })
    announce(said)
  }

  return usePart(
    agent,
    'root',
    {},
    {
      ...props,
      ref,
      tabIndex: -1,
      className: cn(
        'flex min-w-0 flex-col gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-ring has-data-[slot=data-table-agent-bar]:**:data-[slot=data-table-bulk-actions]:bottom-(--agent-bar-space)',
        className,
      ),
      children: (
        // An agent has the actions of the table, and not the buttons in it, which
        // don't check what it may do.
        <div data-agent-hidden='' className='contents'>
          {children}
          {summary.length > 0 && (
            <div
              ref={measureBar}
              role='group'
              aria-label={locale.changedByAgent}
              data-slot='data-table-agent-bar'
              className='sticky bottom-4 z-30 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 rounded-lg border bg-popover p-2 text-popover-foreground shadow-md pointer-coarse:[&_button]:min-h-10'
            >
              <span className='px-2 text-sm font-medium'>{locale.changedByAgent}</span>
              {summary.map((text) => (
                <Badge key={text} variant='secondary'>
                  {text}
                </Badge>
              ))}
              <div className='ms-auto flex gap-2'>
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => {
                    api.undo()
                    finish(locale.undone)
                  }}
                >
                  <Undo2Icon /> {locale.undo}
                </Button>
                <Button
                  size='sm'
                  variant='ghost'
                  onClick={() => {
                    api.keep()
                    finish(locale.kept)
                  }}
                >
                  <CheckIcon /> {locale.keep}
                </Button>
              </div>
            </div>
          )}
        </div>
      ),
    },
    'div',
  )
}
