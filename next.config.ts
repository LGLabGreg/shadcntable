import { createMDX } from 'fumadocs-mdx/next'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Only files, so no request ever runs a function. Redirects and headers are in
  // `vercel.json`, because an export can't have them.
  output: 'export',
  reactCompiler: true,
  // Vercel bills for each image it optimizes.
  images: { unoptimized: true },
}

export default createMDX()(nextConfig)
