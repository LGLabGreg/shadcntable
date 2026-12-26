'use client'

import { Input } from '@/components/ui/input'

import {
  type CellEditorOptions,
  type CellEditorProps,
  defineEditor,
  editorField,
} from '../lib/editor'

export function TextEditor({ draft, onDraftChange, field }: CellEditorProps<string>) {
  return (
    <Input
      {...field}
      type='text'
      autoComplete='off'
      className={editorField}
      value={draft}
      onChange={(event) => onDraftChange(event.target.value)}
    />
  )
}

/** Edits text in a field. */
export function textEditor<TData>(options?: CellEditorOptions<TData>) {
  return defineEditor(
    {
      variant: 'text',
      component: TextEditor,
      toDraft: (value: string | null | undefined) => value ?? '',
      parse: (draft) => ({ value: draft }),
      emptyDraft: '',
    },
    options,
  )
}
