import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker's explicit constrained-build path only; ordinary application defaults stay unchanged.
  experimental: process.env.SERRIAN_BUILD_CPUS ? { cpus: Number(process.env.SERRIAN_BUILD_CPUS), memoryBasedWorkersCount: false }
    // The disposable test site skips the compiler's disk cache. Writing it briefly needs several GB of memory.
    : process.env.SERRIAN_TEST_NEXT_DIST_DIR ? { turbopackFileSystemCacheForDev: false } : undefined,
  // The bounded Docker launcher validates every production entry and generated route separately.
  // Other build paths retain Next's ordinary integrated TypeScript validation.
  typescript: process.env.SERRIAN_BUILD_SEQUENTIAL_CHECKS === "1" ? { ignoreBuildErrors: true, tsconfigPath: "tsconfig.website.json" } : undefined,
  // npm run build uses two folders in turn, so building never disturbs the running site.
  distDir: process.env.SERRIAN_TEST_NEXT_DIST_DIR?.trim() || process.env.SERRIAN_NEXT_DIR?.trim() || undefined,
  // CLAUDE.md is maintained by hand, so the development server must not write to it.
  agentRules: false,
  turbopack: process.env.SERRIAN_TEST_NEXT_DIST_DIR ? { root: process.cwd() } : undefined,
};

export default nextConfig;
