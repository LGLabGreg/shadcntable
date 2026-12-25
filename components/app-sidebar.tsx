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
  useSidebar,
} from '@/components/ui/sidebar'

import { navigation } from '@/lib/navigation'

export function AppSidebar() {
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()

  return (
    <Sidebar className='top-(--header-height) h-[calc(100svh-var(--header-height))]! border-r'>
      <SidebarContent className='bg-background p-2'>
        <nav aria-label='Docs'>
          {navigation.map((section) => (
            <SidebarGroup key={section.title}>
              <SidebarGroupLabel>{section.title}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {section.items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        isActive={pathname === item.href}
                        render={
                          <Link
                            href={item.href}
                            target={item.target}
                            aria-current={pathname === item.href ? 'page' : undefined}
                            onClick={() => setOpenMobile(false)}
                          />
                        }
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
        </nav>
      </SidebarContent>
    </Sidebar>
  )
}
