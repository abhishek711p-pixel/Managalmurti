import type { NextConfig } from "next";

const config: NextConfig = {
  turbopack: { root: __dirname },
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: { "/**": ["./samples/**/*"] },
  devIndicators: false,
  experimental: { serverActions: { bodySizeLimit: "26mb" } },
};

export default config;
