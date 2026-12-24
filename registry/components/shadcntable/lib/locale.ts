'use client'

import { createContext, useContext } from 'react'

export interface LocaleOverrides {
  name: string
  strings: object
}

export interface LocaleSection<TStrings extends object> {
  name: string
  defaults: TStrings
  /** Overrides some strings, for the `sections` of `DataTableLocaleProvider`. */
  with: (strings: Partial<TStrings>) => LocaleOverrides
}

/** Defines the strings of one feature. `name` must be unique. */
export function createLocaleSection<TStrings extends object>(
  name: string,
  defaults: TStrings,
): LocaleSection<TStrings> {
  return { name, defaults, with: (strings) => ({ name, strings }) }
}

export const LocaleContext = createContext<Readonly<Record<string, object>>>({})

/** Reads the strings of a section: the defaults plus any overrides. */
export function useLocale<TStrings extends object>(
  section: LocaleSection<TStrings>,
): TStrings {
  return { ...section.defaults, ...useContext(LocaleContext)[section.name] }
}

export const tableLocale = createLocaleSection('table', {
  noResults: 'No results.',
})
