'use client'

import type { Item, Root } from 'fumadocs-core/page-tree'
import { ExternalLink } from 'lucide-react'
import { usePathname } from 'next/navigation'

import Link from '@/components/link'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'

export function AppSidebar({ tree }: { tree: Root }) {
  return (
    <Sidebar className='top-(--header-height) h-[calc(100svh-var(--header-height))]! border-r'>
      <SidebarContent className='bg-background p-2'>
        <nav aria-label='Docs'>
          {tree.children.map(
            (section) =>
              section.type === 'folder' && (
                <SidebarGroup key={section.$id}>
                  <SidebarGroupLabel>{section.name}</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {section.children.map(
                        (item) =>
                          item.type === 'page' && <PageLink key={item.url} page={item} />,
                      )}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              ),
          )}
        </nav>
      </SidebarContent>
    </Sidebar>
  )
}

function PageLink({ page }: { page: Item }) {
  const isCurrent = usePathname() === page.url
  const { setOpenMobile } = useSidebar()

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={isCurrent}
        render={
          <Link
            href={page.url}
            target={page.external ? '_blank' : undefined}
            aria-current={isCurrent ? 'page' : undefined}
            onClick={() => setOpenMobile(false)}
          />
        }
      >
        <span>{page.name}</span>
        {page.external && <ExternalLink />}
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}
