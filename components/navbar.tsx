'use client'

import { Menu } from 'lucide-react'
import { FaGithub } from 'react-icons/fa6'

import Link from '@/components/link'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@/components/ui/navigation-menu'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

import { cn } from '@/lib/utils'

import { Logo } from './logo'
import { ModeToggle } from './mode-toggle'

interface MenuItem {
  title: string
  url: string
  description?: string
  icon?: React.ReactNode
  items?: MenuItem[]
}

const GITHUB_URL = 'https://github.com/LGLabGreg/shadcntable'

const menu: MenuItem[] = [
  {
    title: 'Documentation',
    url: '/docs/getting-started/installation',
  },
]

export const Navbar = ({ className }: { className?: string }) => {
  return (
    <header className={cn('bg-background sticky top-0 z-50 w-full', className)}>
      <div className='px-5 py-4'>
        {/* Desktop Menu */}
        <div className='hidden items-center justify-between lg:flex'>
          <div className='flex items-center gap-6'>
            <Logo />
            <div className='flex items-center'>
              <NavigationMenu aria-label='Main'>
                <NavigationMenuList>
                  {menu.map((item) => (
                    <MenuItem key={item.title} item={item} />
                  ))}
                </NavigationMenuList>
              </NavigationMenu>
            </div>
          </div>
          <div className='flex items-center gap-2'>
            <Button
              variant='ghost'
              size='icon'
              aria-label='GitHub'
              render={<Link href={GITHUB_URL} target='_blank' />}
            >
              <FaGithub />
            </Button>
            <ModeToggle />
          </div>
        </div>

        {/* Mobile Menu */}
        <div className='block lg:hidden'>
          <div className='flex items-center justify-between'>
            <Logo />
            <Sheet>
              <SheetTrigger
                render={<Button variant='outline' size='icon' aria-label='Open menu' />}
              >
                <Menu />
              </SheetTrigger>
              <SheetContent className='overflow-y-auto'>
                <SheetHeader>
                  <SheetTitle>
                    <Logo />
                  </SheetTitle>
                </SheetHeader>
                <div className='flex flex-col gap-6 p-4'>
                  <Accordion className='gap-4'>
                    {menu.map((item) => (
                      <MobileMenuItem key={item.title} item={item} />
                    ))}
                  </Accordion>

                  <div className='flex gap-2'>
                    <Button
                      variant='ghost'
                      size='icon'
                      aria-label='GitHub'
                      render={<Link href={GITHUB_URL} target='_blank' />}
                    >
                      <FaGithub />
                    </Button>
                    <ModeToggle />
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  )
}

const MenuItem = ({ item }: { item: MenuItem }) => {
  if (item.items) {
    return (
      <NavigationMenuItem key={item.title}>
        <NavigationMenuTrigger>{item.title}</NavigationMenuTrigger>
        <NavigationMenuContent className='bg-popover text-popover-foreground'>
          {item.items.map((subItem) => (
            <NavigationMenuLink
              key={subItem.title}
              className='w-80'
              render={<SubMenuLink item={subItem} />}
            />
          ))}
        </NavigationMenuContent>
      </NavigationMenuItem>
    )
  }

  return (
    <NavigationMenuItem key={item.title}>
      <NavigationMenuLink
        render={<Link href={item.url} />}
        className='bg-background hover:bg-muted hover:text-accent-foreground group inline-flex h-10 w-max items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors'
      >
        {item.title}
      </NavigationMenuLink>
    </NavigationMenuItem>
  )
}

const MobileMenuItem = ({ item }: { item: MenuItem }) => {
  if (item.items) {
    return (
      <AccordionItem key={item.title} value={item.title} className='border-b-0'>
        <AccordionTrigger className='text-md py-0 font-semibold hover:no-underline'>
          {item.title}
        </AccordionTrigger>
        <AccordionContent className='mt-2'>
          {item.items.map((subItem) => (
            <SubMenuLink key={subItem.title} item={subItem} />
          ))}
        </AccordionContent>
      </AccordionItem>
    )
  }

  return (
    <Link key={item.title} href={item.url} className='text-md font-semibold'>
      {item.title}
    </Link>
  )
}

const SubMenuLink = ({
  item,
  className,
  ...props
}: { item: MenuItem } & Omit<React.ComponentProps<typeof Link>, 'href'>) => {
  return (
    <Link
      {...props}
      className={cn(
        'hover:bg-muted hover:text-accent-foreground flex min-w-80 select-none flex-row gap-4 rounded-md p-3 leading-none no-underline outline-none transition-colors',
        className,
      )}
      href={item.url}
    >
      <div className='text-foreground'>{item.icon}</div>
      <div>
        <div className='text-sm font-semibold'>{item.title}</div>
        {item.description && (
          <p className='text-muted-foreground text-sm leading-snug'>{item.description}</p>
        )}
      </div>
    </Link>
  )
}
