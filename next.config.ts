import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Vercel bills for each image it optimizes.
  images: { unoptimized: true },
}

export default nextConfig
