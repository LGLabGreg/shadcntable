'use client'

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
} from '@/components/ui/sidebar'

interface NavigationSectionItem {
  title: string
  items: NavigationItem[]
}

interface NavigationItem {
  title: string
  href: string
  target?: string
}

const navigation: NavigationSectionItem[] = [
  {
    title: 'Getting Started',
    items: [
      { title: 'Installation', href: '/docs/getting-started/installation' },
      { title: 'Quick Start', href: '/docs/getting-started/quick-start' },
      { title: 'Coding Agents', href: '/docs/getting-started/coding-agents' },
    ],
  },
  {
    title: 'Components',
    items: [
      { title: 'DataTable', href: '/docs/components/data-table' },
      { title: 'DataGrid', href: '/docs/components/data-grid' },
      { title: 'Filters', href: '/docs/components/filters' },
      { title: 'Filter Bar', href: '/docs/components/filter-bar' },
      { title: 'Filter Drawer', href: '/docs/components/filter-drawer' },
      { title: 'Filter Counts', href: '/docs/components/filter-counts' },
      { title: 'Fuzzy Search', href: '/docs/components/fuzzy-search' },
      { title: 'Column Sizing', href: '/docs/components/column-sizing' },
      { title: 'Column Pinning', href: '/docs/components/column-pinning' },
      { title: 'Column Order', href: '/docs/components/column-order' },
      { title: 'Row Order', href: '/docs/components/row-order' },
      { title: 'Row Pinning', href: '/docs/components/row-pinning' },
      { title: 'Bulk Actions', href: '/docs/components/bulk-actions' },
      { title: 'Context Menu', href: '/docs/components/context-menu' },
      { title: 'Density', href: '/docs/components/density' },
      { title: 'Cards', href: '/docs/components/cards' },
      { title: 'Cell Selection', href: '/docs/components/cell-selection' },
      { title: 'Cell Editing', href: '/docs/components/cell-editing' },
      { title: 'Range Editing', href: '/docs/components/range-editing' },
      { title: 'Merged Cells', href: '/docs/components/merged-cells' },
      { title: 'Expanding Rows', href: '/docs/components/expanding-rows' },
      { title: 'Grouping', href: '/docs/components/grouping' },
      { title: 'Pivot Tables', href: '/docs/components/pivot-tables' },
      { title: 'Totals', href: '/docs/components/totals' },
      { title: 'Shareable Links', href: '/docs/components/shareable-links' },
      { title: 'Saved Views', href: '/docs/components/saved-views' },
      { title: 'Column Memory', href: '/docs/components/column-memory' },
      { title: 'Export', href: '/docs/components/export' },
      { title: 'Agent', href: '/docs/components/agent' },
    ],
  },
  {
    title: 'Examples',
    items: [{ title: 'Server-side Data', href: '/docs/examples/server-side' }],
  },
  {
    title: 'Help',
    items: [
      {
        title: 'Report issues',
        href: 'https://github.com/LGLabGreg/shadcntable/issues',
        target: '_blank',
      },
    ],
  },
]

export function AppSidebar() {
  const pathname = usePathname()
  return (
    <Sidebar className='top-(--header-height) h-[calc(100svh-var(--header-height))]! border-r'>
      <SidebarContent className='bg-background p-2'>
        {navigation.map((section) => (
          <SidebarGroup key={section.title}>
            <SidebarGroupLabel>{section.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={
                        item.href === '/docs'
                          ? pathname === item.href
                          : pathname.startsWith(item.href)
                      }
                      render={<Link href={item.href} target={item.target} />}
                    >
                      <span>{item.title}</span>
                      {item.target === '_blank' && <ExternalLink />}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  )
}
