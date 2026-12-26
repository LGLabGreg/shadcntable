'use client'

import { MoreHorizontal } from 'lucide-react'
import { type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export interface Task {
  id: string
  title: string
  owner: string
  status: string
}

export const tasks: Task[] = [
  { id: 'T-1', title: 'Write the brief', owner: 'Ada', status: 'Done' },
  { id: 'T-2', title: 'Draw the first sketches', owner: 'Grace', status: 'Done' },
  { id: 'T-3', title: 'Build the prototype', owner: 'Alan', status: 'In progress' },
  { id: 'T-4', title: 'Test it with five people', owner: 'Grace', status: 'Planned' },
  { id: 'T-5', title: 'Fix what they found', owner: 'Alan', status: 'Planned' },
  { id: 'T-6', title: 'Write the docs', owner: 'Ada', status: 'Planned' },
  { id: 'T-7', title: 'Check the translations', owner: 'Margaret', status: 'Planned' },
  { id: 'T-8', title: 'Announce the release', owner: 'Ada', status: 'Planned' },
]
export const getTaskId = (task: Task) => task.id

export function RowMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant='ghost' size='icon-sm' aria-label={label} />}
      >
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent className='w-auto'>{children}</DropdownMenuContent>
    </DropdownMenu>
  )
}

export const ActionsTitle = () => <span className='sr-only'>Actions</span>
