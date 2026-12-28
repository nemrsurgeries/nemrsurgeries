import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Files the PDF code loads from disk at runtime. The build can't detect them,
  // so without this they are missing on Vercel (but still work locally).
  outputFileTracingIncludes: {
    "/api/hospitals/[[]hospitalId[]]/patients/[[]patientId[]]/pdf": [
      "./src/assets/fonts/*",
      "./node_modules/pdfkit/js/standard-fonts/**/*",
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "25mb",
    },
  },
};

export default nextConfig;
