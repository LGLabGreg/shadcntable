'use client'

import { pageLocale } from '@ui-sdk/core'

import { Input } from '@/components/ui/input'

import {
  type CellEditorOptions,
  type CellEditorProps,
  defineEditor,
  editorField,
} from '../lib/editor'

export function NumberEditor({ draft, onDraftChange, field }: CellEditorProps<string>) {
  return (
    <Input
      {...field}
      // A `number` field changes its value on scroll, and hides what is wrong.
      type='text'
      inputMode='decimal'
      autoComplete='off'
      className={editorField}
      value={draft}
      onChange={(event) => onDraftChange(event.target.value)}
    />
  )
}

/** Writes a number the way the page's language does, such as 1,5 in German. */
const formatNumber = (value: number) =>
  new Intl.NumberFormat(pageLocale(), {
    useGrouping: false,
    maximumFractionDigits: 20,
    numberingSystem: 'latn',
  }).format(value)

/** Languages such as French group with spaces that can't be typed. */
const toPlainSpaces = (text: string) => text.replace(/\s/g, ' ')

function getSeparators() {
  const parts = new Intl.NumberFormat(pageLocale(), {
    numberingSystem: 'latn',
    useGrouping: 'always',
  }).formatToParts(1234567.8)
  const find = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return { group: toPlainSpaces(find('group')), decimal: find('decimal') }
}

/** Reads a number in the page's language. `undefined` when it isn't one. */
export function parseNumber(text: string): number | undefined {
  const { group, decimal } = getSeparators()
  // A pasted number can have marks for the direction of text.
  const typed = text.replace(/[\u200e\u200f\u061c]/g, '').replace('\u2212', '-')
  const plain = toPlainSpaces(typed.trim())
  const [whole, ...fractions] = plain.split(decimal)
  // Only groups like 1,234 are left out. In English, 1,5 is a mistake, not 15.
  const groups = group ? whole.split(group) : [whole]
  const isGrouped =
    groups.length === 1 ||
    (/^[-+]?\d{1,3}$/.test(groups[0]) &&
      groups.slice(1, -1).every((part) => /^\d{2,3}$/.test(part)) &&
      /^\d{3}$/.test(groups.at(-1) ?? ''))
  const number = [groups.join(''), ...fractions].join('.')
  if (!isGrouped || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(number)) return undefined
  return Number(number)
}

const PLAIN_NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i

/** Edits a number in a field. An empty field saves `null`. */
export function numberEditor<TData>(options?: CellEditorOptions<TData>) {
  return defineEditor(
    {
      variant: 'number',
      component: NumberEditor,
      toDraft: (value: number | null | undefined) =>
        value == null ? '' : formatNumber(value),
      parse(draft) {
        if (draft.trim() === '') return { value: null }
        const value = parseNumber(draft)
        return value === undefined ? { error: 'notANumber' } : { value }
      },
      emptyDraft: '',
      fromText: (text, isPlain) => {
        const number = text.replace(/\p{Sc}/gu, '').trim()
        const isRead = isPlain && PLAIN_NUMBER.test(number)
        return { draft: isRead ? formatNumber(Number(number)) : number }
      },
    },
    options,
  )
}
