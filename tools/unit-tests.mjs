import { spawn } from "node:child_process";
import { readdir } from "node:fs/promises";
import path from "node:path";

const repositoryRoot = process.cwd();
const roots = [path.join("src", "features"), path.join("tests", "rules")];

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

const testFiles = (await Promise.all(roots.map((root) => discoverTests(path.join(repositoryRoot, root))))).flat().sort();
if (testFiles.length === 0) {
  console.error("test:unit failed: no test files were found in src/features or tests/rules.");
  process.exitCode = 1;
} else {
  console.log(`test:unit discovered ${testFiles.length} test files.`);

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
    console.log(`test:unit passed: ${testFiles.length} test files.`);
  } else {
    console.error(`test:unit failed with exit code ${exitCode}.`);
    process.exitCode = exitCode;
  }
}
