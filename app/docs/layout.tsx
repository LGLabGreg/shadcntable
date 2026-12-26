import { type ReactNode } from 'react'

import { AppSidebar } from '@/components/app-sidebar'
import { Navbar } from '@/components/navbar'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'

import { source } from '@/lib/source'

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className='flex flex-col min-h-svh'>
      <Navbar className='border-b' />
      <SidebarProvider defaultOpen>
        <AppSidebar tree={source.getPageTree()} />
        <SidebarInset id='content' tabIndex={-1} className='min-w-0 outline-none'>
          <SidebarTrigger className='mb-4 md:hidden' />
          {children}
        </SidebarInset>
      </SidebarProvider>
    </div>
  )
}
