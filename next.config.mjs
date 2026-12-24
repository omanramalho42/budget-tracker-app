/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '20mb',
    },
  },
  eslint: {
    ignoreDuringBuilds: true,
}, typescript: {
    ignoreBuildErrors: true
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
