import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // npm run build uses two folders in turn, so building never disturbs the running site.
  distDir: process.env.SERRIAN_TEST_NEXT_DIST_DIR?.trim() || process.env.SERRIAN_NEXT_DIR?.trim() || undefined,
  // npm run build checks types itself, straight after compiling, because doing both at once runs out of memory.
  typescript: { ignoreBuildErrors: process.env.SERRIAN_BUILD_SEQUENTIAL_CHECKS === "1" },
  // The disposable test site skips the compiler's disk cache. Writing it briefly needs several GB of memory.
  experimental: {
    ...(process.env.SERRIAN_TEST_NEXT_DIST_DIR ? { turbopackFileSystemCacheForDev: false } : {}),
    // It would add its own section to AGENTS.md.
    agentUpgrade: false,
  },
  turbopack: process.env.SERRIAN_TEST_NEXT_DIST_DIR ? { root: process.cwd() } : undefined,
  // AGENTS.md and CLAUDE.md are maintained by hand, so the development server must not write to them.
  agentRules: false,
};

export default nextConfig;
