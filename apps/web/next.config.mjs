/** @type {import('next').NextConfig} */
const nextConfig = {
  // Support static export when specified (e.g. for static hosts like GitHub Pages)
  output: process.env.NEXT_EXPORT === 'true' ? 'export' : undefined,
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  images: {
    unoptimized: true,
  },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
