import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  webpack: (
    config,
    { buildId, dev, isServer, defaultLoaders, nextRuntime, webpack }
  ) => {
    const newConfig = {
      ...config,
      watchOptions: {
        poll: 1000, // Check for changes every second
      },
    }
    return newConfig
  },

  turbopack:{},

};

export default nextConfig;
