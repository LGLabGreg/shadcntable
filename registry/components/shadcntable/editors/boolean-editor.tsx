'use client'

import { Checkbox } from '@/components/ui/checkbox'

import { type CellEditorOptions, type CellEditorProps, defineEditor } from '../lib/editor'

export function BooleanEditor({ draft, onSave, field }: CellEditorProps<boolean>) {
  return (
    <Checkbox
      {...field}
      checked={draft}
      onCheckedChange={(checked) => onSave(checked === true)}
    />
  )
}

/** A checkbox that is always there. Space or a click changes it. */
export function booleanEditor<TData>(options?: CellEditorOptions<TData>) {
  return defineEditor(
    {
      variant: 'boolean',
      component: BooleanEditor,
      toDraft: (value: unknown) => value === true,
      parse: (draft) => ({ value: draft }),
      isAlwaysOpen: true,
    },
    options,
  )
}
