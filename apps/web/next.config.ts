import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@productivity/ui", "@productivity/schemas", "@productivity/utils"]
};

export default nextConfig;
