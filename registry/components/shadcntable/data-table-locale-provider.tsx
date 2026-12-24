'use client'

import { type ReactNode, useContext, useMemo } from 'react'

import { LocaleContext, type LocaleOverrides } from './lib/locale'

interface DataTableLocaleProviderProps {
  /** Built with `with()`, e.g. `paginationLocale.with({ rowsPerPage: 'Lignes' })`. */
  sections: readonly LocaleOverrides[]
  children: ReactNode
}

/** Translates the tables inside it. Providers can be nested. */
export function DataTableLocaleProvider({
  sections,
  children,
}: DataTableLocaleProviderProps) {
  const parent = useContext(LocaleContext)
  const value = useMemo(() => {
    const merged: Record<string, object> = { ...parent }
    for (const { name, strings } of sections) {
      merged[name] = { ...merged[name], ...strings }
    }
    return merged
  }, [parent, sections])

  return <LocaleContext value={value}>{children}</LocaleContext>
}
