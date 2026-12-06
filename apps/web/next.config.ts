import type { NextConfig } from 'next';

// NEXT_PUBLIC_DEMO=1 builds the public demo: recorded data only, no backend, no model calls.
const demo = process.env.NEXT_PUBLIC_DEMO === '1';

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  devIndicators: false,
  async rewrites() {
    if (demo) return [];
    return [{ source: '/api/:path*', destination: `${process.env.API_BASE_URL || 'http://127.0.0.1:8000'}/api/:path*` }];
  },
  async redirects() {
    if (!demo) return [];
    // Everything that needs the backend leads back to the recorded demo.
    return ['/experts/:path*', '/claims/:path*', '/compare', '/import', '/methodology', '/review', '/research/:path*', '/research', '/rooms/:path*', '/rooms'].map((source) => ({
      source,
      destination: '/',
      permanent: false,
    }));
  },
};
export default nextConfig;
