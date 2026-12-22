/** @type {import('next').NextConfig} */
const nextConfig = {
  // Google Drive thumbnails (used only in the owner view)
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**.googleusercontent.com" }],
  },
};

export default nextConfig;
