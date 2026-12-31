import { spawn } from "node:child_process";
import { readdir } from "node:fs/promises";
import path from "node:path";

const repositoryRoot = process.cwd();
const featuresRoot = path.join(repositoryRoot, "src", "features");

async function discoverTests(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const tests = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      tests.push(...await discoverTests(entryPath));
    } else if (entry.isFile() && /\.test\.tsx?$/.test(entry.name)) {
      tests.push(path.relative(repositoryRoot, entryPath));
    }
  }

  return tests;
}

const testFiles = (await discoverTests(featuresRoot)).sort();
if (testFiles.length === 0) {
  console.error("test:unit failed: no src/features/**/*.test.ts or .test.tsx files were found.");
  process.exitCode = 1;
} else {
  console.log(`test:unit discovered ${testFiles.length} feature test files.`);

  const exitCode = await new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["--import", "./tests/css-modules.mjs", "--import", "tsx", "--test", ...testFiles],
      { cwd: repositoryRoot, stdio: "inherit" },
    );
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (signal) {
        console.error(`test:unit terminated by signal ${signal}.`);
        resolve(1);
      } else {
        resolve(code ?? 1);
      }
    });
  });

  if (exitCode === 0) {
    console.log(`test:unit passed: ${testFiles.length} feature test files.`);
  } else {
    console.error(`test:unit failed with exit code ${exitCode}.`);
    process.exitCode = exitCode;
  }
}
