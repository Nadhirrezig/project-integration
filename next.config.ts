import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // CV en PDF (2 Mo max) envoyés via Server Action
    serverActions: { bodySizeLimit: "3mb" },
  },
};

export default nextConfig;
