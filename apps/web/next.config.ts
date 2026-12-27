import type { NextConfig } from 'next';

// * Where uploaded images are served from. Without it only local images load.
const filesUrl = process.env.FILES_URL?.replace(/\/$/, '');

const nextConfig: NextConfig = {
  images: {
    remotePatterns: filesUrl ? [new URL(`${filesUrl}/**`)] : [],
  },
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // * The old site had a separate /achievements page. Keeps shared links working.
  redirects: async () => [
    { source: '/achievements', destination: '/#achievements', permanent: true },
  ],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
