import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["unpdf", "mammoth"],
  // Fixtures are read with fs at runtime (sample digest + cached Gemini drafts): ship them with the serverless functions.
  outputFileTracingIncludes: { "/**": ["./fixtures/**/*"] },
};
export default nextConfig;
