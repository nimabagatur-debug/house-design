/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // react-konva pulls in the node "canvas" package only for server rendering; the editor is client-only
  webpack: (config) => {
    config.externals = [...(config.externals || []), { canvas: 'canvas' }];
    return config;
  },
};
export default nextConfig;
