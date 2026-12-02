import { spawn } from "node:child_process";
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const vitestCli = fileURLToPath(new URL("../node_modules/vitest/vitest.mjs", import.meta.url));
const args = [vitestCli, ...process.argv.slice(2)];

function runVitest() {
  return new Promise((resolve, reject) => {
    const logDir = mkdtempSync(join(tmpdir(), "stovo-vitest-"));
    const logPath = join(logDir, "vitest.log");
    const logFd = openSync(logPath, "w");
    const child = spawn(process.execPath, args, { stdio: ["inherit", "pipe", "pipe"] });
    let settled = false;
    let logClosed = false;
    const closeLog = () => {
      if (!logClosed) {
        closeSync(logFd);
        logClosed = true;
      }
    };
    for (const [stream, output] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
      stream.on("data", (chunk) => {
        writeSync(logFd, chunk);
        output.write(chunk);
      });
    }

    child.once("error", (error) => {
      if (settled) return;
      settled = true;
      closeLog();
      rmSync(logDir, { recursive: true, force: true });
      reject(error);
    });
    child.once("close", (code, signal) => {
      if (settled) return;
      settled = true;
      closeLog();
      const output = readFileSync(logPath, "utf8");
      rmSync(logDir, { recursive: true, force: true });
      resolve({ code: code ?? 1, signal, output });
    });
  });
}

let result = await runVitest();
const workerStartupTimedOut =
  result.output.includes("[vitest-pool-runner]: Timeout waiting for worker to respond") &&
  result.output.includes("[vitest-pool]: Failed to start") &&
  result.output.includes(" worker for test files ");

if (process.env.CI === "true" && result.code !== 0 && workerStartupTimedOut) {
  console.error("Vitest worker startup timed out; retrying the test command once.");
  result = await runVitest();
}

if (result.signal) {
  process.kill(process.pid, result.signal);
} else {
  process.exitCode = result.code;
}
