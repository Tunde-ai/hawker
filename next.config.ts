import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  transpilePackages: ['@hawker/db', '@hawker/types', 'mapbox-gl'],
  webpack: (config) => {
    // NodeNext ESM packages use .js extensions in TypeScript source imports.
    // Webpack needs this resolver fallback to find the actual .ts files.
    config.resolve.extensionAlias = {
      '.js': ['.ts', '.js'],
      '.mjs': ['.mts', '.mjs'],
      '.cjs': ['.cts', '.cjs'],
    }
    return config
  },
}

export default nextConfig
