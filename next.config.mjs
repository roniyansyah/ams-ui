/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    // Same-origin relative base so src/lib/api.ts calls /api/v1 on port 3000 without touching src/
    NEXT_PUBLIC_API_URL: '/',
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
