import NextLink from 'next/link'

/**
 * The website's link. Prefetching is always off, because every prefetch is a
 * request that Vercel bills for.
 */
export default function Link(
  props: Omit<React.ComponentProps<typeof NextLink>, 'prefetch'>,
) {
  return <NextLink {...props} prefetch={false} />
}
