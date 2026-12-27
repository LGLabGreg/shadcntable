export const IS_PRODUCTION = process.env.VERCEL_ENV === 'production'

export const siteConfig = {
  name: 'shadcntable',
  /** The address Google indexes. `shadcntable.com` redirects to it, so a canonical can't use that one. */
  url: 'https://www.shadcntable.com',
  title: 'Shadcn Data Table and Grid, Built on UI SDK',
  description:
    'Free shadcn data table and data grid for React, built on UI SDK and TanStack Table v9. Sorting, filters, editing and pivot tables, installed with the shadcn CLI.',
  creator: 'LGLab',
  github: 'https://github.com/LGLabGreg/shadcntable',
}

const image = {
  url: '/opengraph-image.png',
  width: 1200,
  height: 630,
  alt: 'A shadcn data table with search, filters, sorting and pagination, built on UI SDK',
}

/** What every page shares in its Open Graph and Twitter tags. Next.js doesn't merge them. */
export const socialMetadata = {
  openGraph: { siteName: siteConfig.name, locale: 'en_US', images: [image] },
  twitter: { card: 'summary_large_image' as const, images: [image] },
}
