'use client'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { cn } from '@/lib/utils'

import {
  type CellEditorOptions,
  type CellEditorProps,
  type EditorOption,
  defineEditor,
  editorField,
} from '../lib/editor'

export interface SelectEditorOptions {
  options: EditorOption[]
}

type SelectDraft = EditorOption['value'] | null

export function SelectEditor({
  draft,
  onSave,
  onClose,
  field,
  options,
}: CellEditorProps<SelectDraft> & SelectEditorOptions) {
  return (
    <Select
      items={options.map(({ label, value }) => ({ label, value: String(value) }))}
      value={draft === null ? null : String(draft)}
      // The grid presses the button, so it starts closed.
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
      onValueChange={(next) => {
        const option = options.find(({ value }) => String(value) === next)
        if (option) onSave(option.value)
      }}
    >
      <SelectTrigger {...field} className={cn(editorField, 'data-[size=default]:h-full')}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={String(option.value)}>
            {option.icon && <option.icon className='text-muted-foreground' />}
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Picks one of the options. */
export function selectEditor<TData>(
  options: SelectEditorOptions & CellEditorOptions<TData>,
) {
  return defineEditor(
    {
      variant: 'select',
      component: SelectEditor,
      toDraft: (value: SelectDraft | undefined) => value ?? null,
      parse: (draft) => ({ value: draft }),
      fromText: (text) => {
        const wanted = text.trim().toLowerCase()
        if (!wanted) return { draft: null }
        const names = (one: EditorOption) => [String(one.value), one.label]
        const option = options.options.find((one) =>
          names(one).some((name) => name.toLowerCase() === wanted),
        )
        return option ? { draft: option.value } : { error: 'notAnOption' }
      },
    },
    options,
  )
}
