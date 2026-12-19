/** @type {import('next').NextConfig} */
const spa = process.env.NEXT_PUBLIC_SPA === '1';
const nextConfig = {
  reactStrictMode: true,
  // NEXT_PUBLIC_SPA=1 builds a static one-page preview (used for the hosted preview); normal builds are a regular Next.js app
  ...(spa ? { output: 'export', images: { unoptimized: true }, distDir: '.next-spa' } : {}),
  // react-konva pulls in the node "canvas" package only for server rendering; the editor is client-only
  webpack: (config) => {
    config.externals = [...(config.externals || []), { canvas: 'canvas' }];
    return config;
  },
};
export default nextConfig;
