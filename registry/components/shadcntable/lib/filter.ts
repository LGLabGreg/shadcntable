import type { TableFeatures } from '@tanstack/react-table'
import type { ComponentType } from 'react'

import { createLocaleSection } from './locale'

type FilterFunction = NonNullable<TableFeatures['filterFns']>[string]

export interface FilterOption {
  label: string
  value: string | number
  icon?: ComponentType<{ className?: string }>
}

/** What is in the rows that the other filters keep. It is plain data, so it can come from a server. */
export interface FilterFacets {
  /** How many rows have each value. */
  counts?: Array<{ value: unknown; count: number }>
  /** The lowest number. */
  min?: number
  /** The highest number. */
  max?: number
}

export interface FilterComponentProps<TValue> {
  value: TValue | undefined
  /** Call it with `undefined` to remove the filter. */
  onChange: (value: TValue | undefined) => void
  /** The column's name. Every input needs it in its label. */
  columnTitle: string
  /** The active rule, for a filter with `rules`. */
  rule?: string
  /** Set when the table has the `faceting` feature. */
  facets?: FilterFacets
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
  /** Shows the value in the filter bar. */
  summary?: ComponentType<{ value: unknown; rule?: string }>
  /** Used unless the column sets its own `filterFn`. */
  filterFn?: FilterFunction
  /** The names of its rules. The first is the default. */
  rules?: string[]
  /** What a server gets, when that isn't the value itself. */
  toRequest?: (value: unknown, rule: string) => unknown
}

type InjectedProps = keyof FilterComponentProps<unknown>

interface AnyFilterProps {
  value: unknown
  onChange: (value: never) => void
}

type FilterOptions<TProps> = Omit<TProps, InjectedProps> & FilterText

/** The names of the rules. A rule that isn't here shows its own key. */
export const filterRulesLocale = createLocaleSection('filterRules', {
  contains: 'contains',
  notContains: 'doesn’t contain',
  is: 'is',
  isNot: 'is not',
  anyOf: 'is any of',
  noneOf: 'is none of',
  between: 'is between',
  before: 'is before',
  after: 'is after',
})

/** How a filter with another rule than its default is stored. */
export interface FilterRuleValue {
  rule: string
  value: unknown
}

function isRuleValue(value: unknown): value is FilterRuleValue {
  return typeof value === 'object' && value !== null && 'rule' in value
}

/** Splits a stored value. A plain one has the default rule. */
export function readFilterValue(
  stored: unknown,
  [defaultRule]: string[] = [],
): { rule: string | undefined; value: unknown } {
  return defaultRule !== undefined && isRuleValue(stored)
    ? stored
    : { rule: defaultRule, value: stored }
}

/** Makes the value to store. It stays plain for the default rule. */
export function createFilterValue(
  value: unknown,
  rule: string | undefined,
  [defaultRule]: string[] = [],
): unknown {
  return value === undefined || rule === undefined || rule === defaultRule
    ? value
    : { rule, value }
}

type FilterFunctionHooks = Pick<FilterFunction, 'autoRemove' | 'resolveFilterValue'>

/** The opposite of a filter function, for a rule such as "is not". */
export function not(filterFn: FilterFunction): FilterFunction {
  const opposite: FilterFunction = (row, columnId, value, addMeta) =>
    !filterFn(row, columnId, value, addMeta)
  const { autoRemove, resolveFilterValue }: FilterFunctionHooks = filterFn
  return Object.assign(opposite, { autoRemove, resolveFilterValue })
}

function createRulesFilterFn(rules: Record<string, FilterFunction>): FilterFunction {
  const names = Object.keys(rules)
  const read = (stored: unknown) => {
    const { rule = '', value } = readFilterValue(stored, names)
    return { filterFn: rules[rule] ?? rules[names[0]], value }
  }
  type Resolved = ReturnType<typeof read>
  const filter: FilterFunction = (row, columnId, resolved: Resolved, addMeta) =>
    resolved.filterFn(row, columnId, resolved.value, addMeta)
  const hooks: FilterFunctionHooks = {
    resolveFilterValue: (stored, column) => {
      const { filterFn, value } = read(stored)
      return { filterFn, value: filterFn.resolveFilterValue?.(value, column) ?? value }
    },
    autoRemove: (stored, column) => {
      const { filterFn, value } = read(stored)
      return filterFn.autoRemove?.(value, column) ?? value === undefined
    },
  }
  return Object.assign(filter, hooks)
}

/**
 * Makes a value for `meta.filter`. The component gets `options` as props.
 * The popover shows the `title` and `description` options.
 *
 * Pass `rules` instead of `filterFn` to let people choose between several, such
 * as "is" and "is not". The first is the default, and its value is stored as it
 * is. The value of another one is stored as `{ rule, value }`.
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
  {
    rules,
    ...definition
  }: {
    variant: TVariant
    component: ComponentType<TProps>
    /** Shows the value in the filter bar. It gets `value`, `rule` and the options. */
    summary?: ComponentType<Omit<TProps, Exclude<InjectedProps, 'value' | 'rule'>>>
    /** What a server gets, when that isn't the value itself. */
    toRequest?: (value: NonNullable<TProps['value']>, rule: string) => unknown
  } & (
    | { filterFn?: FilterFunction; rules?: undefined }
    | { rules: Record<string, FilterFunction>; filterFn?: undefined }
  ),
  options?: FilterOptions<NoInfer<TProps>>,
): DataTableFilter & { variant: TVariant } {
  // The popover only knows the value as `unknown`. The component and its
  // `filterFn` are defined together, so they agree on the real type.
  const component = definition.component as unknown as DataTableFilter['component']
  const summary = definition.summary as unknown as DataTableFilter['summary']
  return {
    ...options,
    ...definition,
    component,
    summary,
    toRequest: definition.toRequest as DataTableFilter['toRequest'],
    ...(rules && {
      filterFn: createRulesFilterFn(rules),
      rules: Object.keys(rules),
    }),
  }
}

/**
 * The options of a filter with their counts. Without `options`, every value in
 * the rows is one. The chosen ones stay, also when no row has them.
 */
export function getFilterOptions(
  options: FilterOption[] | undefined,
  facets: FilterFacets | undefined,
  chosen: Array<FilterOption['value']>,
): Array<FilterOption & { count?: number }> {
  const counts =
    facets?.counts && new Map(facets.counts.map(({ value, count }) => [value, count]))
  const values = new Set([...(counts?.keys() ?? []), ...chosen])
  const all =
    options ??
    [...values]
      .filter(
        (value): value is FilterOption['value'] =>
          typeof value === 'number' || (typeof value === 'string' && value !== ''),
      )
      .map((value) => ({ label: String(value), value }))
      .toSorted((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))

  return all.map((option) => ({
    ...option,
    count: counts && (counts.get(option.value) ?? 0),
  }))
}
