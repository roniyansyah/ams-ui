import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => ({
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
  eslint: {
    ignoreDuringBuilds: true,
  },
  env: {
    // Same-origin relative base so src/lib/api.ts calls /api/v1 on port 3000 without touching src/
    NEXT_PUBLIC_API_URL: '/',
  },
  images: {
    unoptimized: true,
  },
});

export default nextConfig;
