'use client'

import { DialogShortcut } from '@ui-sdk/react/dialog'
import { Search } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

const DocsSearchBox = dynamic(() => import('@/components/docs-search-box'), {
  loading: () => <p className='py-6 text-center'>Loading…</p>,
})

/** The search of the header: a button, and a dialog that Ctrl+K or Cmd+K opens too. */
export function DocsSearch() {
  const [isOpen, setIsOpen] = useState(false)
  const router = useRouter()

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        shortcut='mod+k'
        render={
          <Button
            variant='outline'
            className='size-9 px-0 text-muted-foreground lg:w-60 lg:justify-start lg:px-3'
          />
        }
      >
        <Search />
        <span className='sr-only lg:not-sr-only'>Search the docs</span>
        <DialogShortcut className='ml-auto hidden text-xs lg:inline' />
      </DialogTrigger>
      <DialogContent
        // Without this, a tap on the button doesn't open the keyboard of a phone.
        initialFocus='input'
        showCloseButton={false}
        className='top-[15%] translate-y-0 overflow-hidden p-0 sm:max-w-xl'
      >
        <DialogHeader className='sr-only'>
          <DialogTitle>Search the docs</DialogTitle>
          <DialogDescription>Type to find a page or a heading.</DialogDescription>
        </DialogHeader>
        <DocsSearchBox
          onClose={() => setIsOpen(false)}
          onSelect={(url) => {
            setIsOpen(false)
            router.push(url)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}
