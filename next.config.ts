import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack:{
    
  },
  
  serverExternalPackages: ['@prisma/client', 'pg'],
  
};

export default nextConfig;
