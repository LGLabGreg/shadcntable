import type { TableFeatures } from '@tanstack/react-table'
import type { ComponentType } from 'react'

type FilterFunction = NonNullable<TableFeatures['filterFns']>[string]

export interface FilterOption {
  label: string
  value: string | number
  icon?: ComponentType<{ className?: string }>
}

export interface FilterComponentProps<TValue> {
  value: TValue | undefined
  /** Call it with `undefined` to remove the filter. */
  onChange: (value: TValue | undefined) => void
}

export interface FilterText {
  /** Heading shown at the top of the filter popover. */
  title?: string
  /** Helper text shown under the title. */
  description?: string
}

/** The value of `meta.filter`. Usually made by a function such as `textFilter()`. */
export interface DataTableFilter extends FilterText {
  /** A name for this kind of filter that can be saved, e.g. in a URL. */
  variant: string
  component: ComponentType<FilterComponentProps<unknown>>
  /** Used unless the column sets its own `filterFn`. */
  filterFn?: FilterFunction
}

interface AnyFilterProps {
  value: unknown
  onChange: (value: never) => void
}

type FilterOptions<TProps> = Omit<TProps, keyof AnyFilterProps> & FilterText

/**
 * Makes a value for `meta.filter`. The component gets `options` as props.
 * The popover shows the `title` and `description` options.
 *
 * @example
 * const adultsFilter = defineFilter({
 *   variant: 'adults',
 *   component: AdultsCheckbox,
 *   filterFn: (row, columnId, adultsOnly: boolean) =>
 *     !adultsOnly || row.getValue<number>(columnId) >= 18,
 * })
 */
export function defineFilter<TVariant extends string, TProps extends AnyFilterProps>(
  definition: {
    variant: TVariant
    component: ComponentType<TProps>
    filterFn?: FilterFunction
  },
  options?: FilterOptions<NoInfer<TProps>>,
): DataTableFilter & { variant: TVariant } {
  // The popover only knows the value as `unknown`. The component and its
  // `filterFn` are defined together, so they agree on the real type.
  const component = definition.component as unknown as DataTableFilter['component']
  return { ...options, ...definition, component }
}
