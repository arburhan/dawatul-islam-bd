import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n.ts');

const nextConfig: NextConfig = {
  // Pin the project root so a stray lockfile/workspace file in a parent
  // folder (e.g. ~/pnpm-workspace.yaml) isn't picked as the root.
  turbopack: { root: process.cwd() },
  outputFileTracingRoot: process.cwd(),

  // Internationalization configuration
  async redirects() {
    return [
      {
        source: '/',
        destination: '/bn',
        permanent: false,
        has: [
          {
            type: 'header',
            key: 'accept-language',
            value: '(.*bn.*)',
          },
        ],
      },
    ];
  },

  // Image optimization
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        pathname: '/**',
      },
    ],
  },
};

export default withNextIntl(nextConfig);
