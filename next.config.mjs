import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

/** @type {import('next').NextConfig} */
const nextConfig = {
  // atalhos criados antes da tela de lançamento rápido continuam valendo
  redirects: async () => [
    {
      source: '/transactions',
      has: [{ type: 'query', key: 'nova', value: '(gasto|entrada)' }],
      destination: '/rapido',
      permanent: false,
    },
  ],
  experimental: {
    // o ws usa módulos nativos opcionais, que o empacotador quebra
    serverComponentsExternalPackages: ['ws'],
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

export default withNextIntl(nextConfig);
