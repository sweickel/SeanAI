import type { NextConfig } from "next";
import * as path from "node:path";


const nextConfig: NextConfig = {
  turbopack: {
    root: path.join(__dirname, "./"),
  },
  /* config options here */
  reactStrictMode: true,
};

export default nextConfig;
