import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fonts are read from disk when a PDF is generated, so ship them with it.
  outputFileTracingIncludes: {
    "/api/hospitals/[[]hospitalId[]]/patients/[[]patientId[]]/pdf": [
      "./src/assets/fonts/*",
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "25mb",
    },
  },
};

export default nextConfig;
