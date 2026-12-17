import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const cmd = process.argv[2] || "dev";
const extraArgs = process.argv.slice(3);
const cwd = process.cwd();

const wasmDir = path.join(cwd, "node_modules", "@next", "swc-wasm-nodejs");
const env = { ...process.env };

if (process.platform === "win32" && fs.existsSync(wasmDir) && !env.NEXT_TEST_WASM_DIR) {
  env.NEXT_TEST_WASM_DIR = wasmDir;
}

const nextBin = path.join(cwd, "node_modules", "next", "dist", "bin", "next");
const args = [nextBin, cmd];

// Use webpack when WASM fallback is active so native Turbopack binary isn't required
if ((cmd === "dev" || cmd === "build") && env.NEXT_TEST_WASM_DIR && !extraArgs.includes("--webpack") && !extraArgs.includes("--turbopack")) {
  args.push("--webpack");
}
args.push(...extraArgs);

const child = spawn(process.execPath, args, {
  cwd,
  env,
  stdio: "inherit",
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
