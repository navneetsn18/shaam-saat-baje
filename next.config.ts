import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Cover art comes from the iTunes catalogue, with YouTube stills as the fallback.
    remotePatterns: [
      { protocol: "https", hostname: "*.mzstatic.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
    ],
  },
};

export default nextConfig;
