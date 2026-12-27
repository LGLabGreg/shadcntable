import type { Metadata } from 'next'
import { Geist_Mono, Inter } from 'next/font/google'
import Script from 'next/script'

import { ThemeProvider } from '@/components/theme-provider'

import { IS_PRODUCTION, siteConfig, socialMetadata } from '@/lib/config'

import './globals.css'

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
})

const fontMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  weight: ['400'],
})

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.title} - ${siteConfig.name}`,
    template: `%s - ${siteConfig.name}`,
  },
  description: siteConfig.description,
  creator: siteConfig.creator,
  openGraph: {
    ...socialMetadata.openGraph,
    type: 'website',
    url: '/',
    title: siteConfig.title,
    description: siteConfig.description,
  },
  twitter: {
    ...socialMetadata.twitter,
    title: siteConfig.title,
    description: siteConfig.description,
  },
  icons: {
    icon: '/favicon.ico',
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang='en' suppressHydrationWarning>
      <body className={`${inter.variable} ${fontMono.variable} font-sans antialiased`}>
        <ThemeProvider
          attribute='class'
          defaultTheme='system'
          enableSystem
          disableTransitionOnChange
        >
          <a
            href='#content'
            className='sr-only z-60 rounded-md border bg-background px-4 py-2 focus:not-sr-only focus:fixed focus:start-4 focus:top-4'
          >
            Skip to content
          </a>
          {children}
        </ThemeProvider>
        {IS_PRODUCTION && (
          <Script
            strategy='lazyOnload'
            src='https://cloud.umami.is/script.js'
            data-website-id={process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID}
          />
        )}
      </body>
    </html>
  )
}
