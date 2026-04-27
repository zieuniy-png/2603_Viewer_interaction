import * as esbuild from "esbuild";
import { readFileSync, writeFileSync } from "fs";

const isWatch = process.argv.includes("--watch");

const codeConfig = {
  entryPoints: ["src/code.ts"],
  bundle: true,
  outfile: "dist/code.js",
  target: "es2020",
  format: "iife",
};

const uiConfig = {
  entryPoints: ["src/ui.ts"],
  bundle: true,
  outfile: "dist/ui.bundle.js",
  target: "es2020",
  format: "iife",
};

function buildUI() {
  const html = readFileSync("src/ui.html", "utf8");
  const css = readFileSync("src/ui.css", "utf8");
  let js = "";
  try {
    js = readFileSync("dist/ui.bundle.js", "utf8");
  } catch {}
  const output = html
    .replace("/* __CSS__ */", css)
    .replace("/* __JS__ */", js);
  writeFileSync("dist/ui.html", output);
}

async function build() {
  await esbuild.build(codeConfig);
  await esbuild.build(uiConfig);
  buildUI();
  console.log("Build complete.");
}

async function watch() {
  const codeCtx = await esbuild.context(codeConfig);
  const uiCtx = await esbuild.context(uiConfig);
  await codeCtx.watch();
  await uiCtx.watch();
  console.log("Watching for changes...");
}

if (isWatch) {
  watch();
} else {
  build();
}
