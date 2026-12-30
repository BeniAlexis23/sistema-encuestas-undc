import type { NextConfig } from 'next';
import path from 'node:path';
const nextConfig: NextConfig = {
  ...(process.env.DOCKER_BUILD === 'true'
    ? { output: 'standalone', outputFileTracingRoot: path.resolve(process.cwd(), '..') }
    : {}),
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.API_INTERNAL_URL || 'http://127.0.0.1:4000'}/api/:path*`,
      },
    ];
  },
};
export default nextConfig;
