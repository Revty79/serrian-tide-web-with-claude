import { execFileSync } from "node:child_process";

/** Run Git in a folder. */
export function repository(folder) {
  const run = (args, options = {}) => execFileSync("git", args, { cwd: folder, maxBuffer: 1 << 30, windowsHide: true, stdio: ["pipe", "pipe", "pipe"], ...options });
  const text = (...args) => run(args, { encoding: "utf8" }).trim();
  const lines = (...args) => text(...args).split("\n").filter(Boolean);
  const works = (...args) => { try { run(args); return true; } catch { return false; } };
  return { folder, run, text, lines, works };
}
