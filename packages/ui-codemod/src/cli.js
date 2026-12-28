#!/usr/bin/env node
import { readFile, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import fg from "fast-glob";
import { transformButtonSizes, transformButtonSizeStyles } from "./button-sizes.js";
import { transformJavaScript, transformPackageJson, transformStyles } from "./transform.js";

const usage = `Usage:
  ui-codemod migrate [path] [--source all|ui-kit|cunningham] [--write] [--check]
  ui-codemod button-sizes [path] [--write]

Both commands are read-only by default. Use --write to update files in place.
Run button-sizes --write only once: a second run would shift the sizes again.
Lockfiles, dependencies, build outputs and generated files are always ignored.`;

function parseArguments(argv) {
  const command = argv[0];
  if (command !== "migrate" && command !== "button-sizes") throw new Error(usage);
  const options = { command, path: ".", source: "all", write: false, check: false };
  let pathSet = false;
  for (let index = 1; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--write") options.write = true;
    else if (command !== "migrate" && argument.startsWith("-")) {
      throw new Error(`Unknown argument: ${argument}\n\n${usage}`);
    }
    else if (argument === "--check") options.check = true;
    else if (argument === "--source") options.source = argv[++index];
    else if (argument.startsWith("--source=")) options.source = argument.slice("--source=".length);
    else if (!argument.startsWith("-") && !pathSet) {
      options.path = argument;
      pathSet = true;
    } else throw new Error(`Unknown argument: ${argument}\n\n${usage}`);
  }
  if (!new Set(["all", "ui-kit", "cunningham"]).has(options.source)) {
    throw new Error(`Invalid --source value: ${options.source}`);
  }
  if (options.write && options.check) throw new Error("--write and --check cannot be used together.");
  return options;
}

async function collectFiles(target) {
  const targetStat = await stat(target);
  if (targetStat.isFile()) return [target];
  return fg(
    ["**/*.{js,jsx,ts,tsx,mjs,cjs,css,scss,sass}", "**/package.json"],
    {
      cwd: target,
      absolute: true,
      onlyFiles: true,
      dot: true,
      ignore: [
        "**/.git/**",
        "**/node_modules/**",
        "**/dist/**",
        "**/build/**",
        "**/coverage/**",
        "**/storybook-static/**",
        "**/*.lock",
        "**/yarn.lock",
        "**/package-lock.json",
        "**/pnpm-lock.yaml",
        "**/cunningham-tokens.{js,ts,css,scss}",
      ],
    },
  );
}

const isStyleSheet = (filePath) => /\.(?:css|scss|sass)$/.test(filePath);

function printReport({ changes, issues, write }) {
  for (const filePath of changes) {
    console.log(`${write ? "updated" : "would update"} ${filePath}`);
  }
  for (const item of issues) {
    console.error(`warning ${item.filePath}${item.line ? `:${item.line}` : ""} ${item.message}`);
  }
  console.log(`${changes.length} file(s) ${write ? "updated" : "to update"}; ${issues.length} warning(s).`);
}

async function migrateButtonSizes(target, { write }) {
  const outputs = new Map();
  const issues = [];
  const alreadyMigrated = [];
  for (const filePath of await collectFiles(target)) {
    if (filePath.endsWith("package.json")) continue;
    const input = await readFile(filePath, "utf8");
    const transform = isStyleSheet(filePath) ? transformButtonSizeStyles : transformButtonSizes;
    const result = transform(input, filePath);
    issues.push(...result.issues);
    alreadyMigrated.push(...result.alreadyMigrated);
    if (result.changed) outputs.set(filePath, result.output);
  }

  // Checked over the whole project before writing: half of it migrated twice
  // could not be told apart from the other half.
  if (alreadyMigrated.length > 0) {
    const places = alreadyMigrated.map(({ filePath, line }) => `  ${filePath}${line ? `:${line}` : ""}`);
    throw new Error(
      `The "large" button size is already used, so the sizes look migrated. Nothing was changed.\n${places.join("\n")}`,
    );
  }

  if (write) {
    for (const [filePath, output] of outputs) await writeFile(filePath, output);
  }
  printReport({ changes: [...outputs.keys()], issues, write });
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const target = resolve(process.cwd(), options.path);
  if (options.command === "button-sizes") {
    await migrateButtonSizes(target, options);
    return;
  }
  const packageRoot = dirname(fileURLToPath(import.meta.url));
  const iconNames = JSON.parse(await readFile(resolve(packageRoot, "icon-manifest.json"), "utf8"));
  const rootNames = JSON.parse(await readFile(resolve(packageRoot, "root-manifest.json"), "utf8"));
  const files = await collectFiles(target);
  const changes = [];
  const issues = [];

  for (const filePath of files) {
    const input = await readFile(filePath, "utf8");
    let result;
    if (filePath.endsWith("package.json")) {
      result = transformPackageJson(input, filePath, options);
    } else if (isStyleSheet(filePath)) {
      result = transformStyles(input, filePath, options);
    } else {
      result = transformJavaScript(input, filePath, { ...options, iconNames, rootNames });
    }
    issues.push(...result.issues);
    if (!result.changed) continue;
    changes.push(filePath);
    if (options.write) await writeFile(filePath, result.output);
  }

  printReport({ changes, issues, write: options.write });
  if (options.check && (changes.length > 0 || issues.length > 0)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 2;
});
