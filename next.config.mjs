import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // o ws usa módulos nativos opcionais, que o empacotador quebra
    serverComponentsExternalPackages: ['ws'],
    serverActions: {
      bodySizeLimit: '20mb',
    },
    // 🔥 ISSO AQUI resolve o erro de 10MB
    api: {
      bodyParser: {
        sizeLimit: "20mb",
      },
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

export default withNextIntl(nextConfig);
