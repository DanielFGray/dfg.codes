import { WebContainer, type WebContainerProcess } from "@webcontainer/api";
import { assembleFileTree, getScaffolding } from "./node-preview-scaffolding";

let wc: WebContainer | null = null;
let serverProcess: WebContainerProcess | null = null;
let serverReadyUnsub: (() => void) | null = null;
let silent = false; // suppress relay during warmup

// Serialize operations so warmup and run don't overlap
let opQueue: Promise<void> = Promise.resolve();
function enqueue(fn: () => Promise<void>): Promise<void> {
  opQueue = opQueue.then(fn, fn);
  return opQueue;
}

// Relay status/output to parent so it can render the UI
function relay(msg: Record<string, unknown>) {
  window.parent.postMessage(msg, "*");
}

// Strip ANSI escape sequences (colors, cursor movement, etc.)
function stripAnsi(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1b\[[0-9;]*[a-zA-Z]|\x1b\].*?(\x07|\x1b\\)/g, "");
}

function setStatus(text: string) {
  if (!silent) relay({ type: "wc-status", text });
}

function addLine(text: string, lineType: "stdout" | "stderr" | "system" = "stdout") {
  // Handle \r (carriage return): only keep the last segment, like a real terminal
  const afterCR = text.includes("\r") ? text.split("\r").pop()! : text;
  const clean = stripAnsi(afterCR).trim();
  if (!clean) return;
  // Skip spinner-only lines (npm progress: \ | / -)
  if (/^[\\|/\-\s]+$/.test(clean)) return;
  if (!silent) relay({ type: "wc-terminal", text: clean, lineType });
}

async function boot(): Promise<WebContainer> {
  if (wc) return wc;
  setStatus("Booting WebContainer...");
  addLine("Booting WebContainer...", "system");
  wc = await WebContainer.boot();
  return wc;
}

/**
 * Pre-install common packages so first "Run" click is fast.
 * Runs silently — no status/terminal messages relayed to parent.
 */
async function warmup() {
  return enqueue(async () => {
    silent = true;
    try {
      const instance = await boot();

      const basePkg = {
        name: "sandbox",
        private: true,
        scripts: { dev: "vite" },
        dependencies: {
          react: "latest",
          "react-dom": "latest",
          express: "latest",
        },
        devDependencies: {
          vite: "latest",
          "@vitejs/plugin-react": "latest",
          typescript: "latest",
        },
      };

      await instance.mount({
        "package.json": {
          file: { contents: JSON.stringify(basePkg, null, 2) },
        },
      });

      const install = await instance.spawn("npm", ["install"]);
      // Warmup output is discarded and never shown, so a failed pipe has no reporting path.
      void install.output.pipeTo(new WritableStream({ write() {} }));
      await install.exit;

      relay({ type: "wc-warmed" });
    } finally {
      silent = false;
    }
  });
}

/**
 * Remove all files except node_modules and .vite cache (to preserve
 * installed packages and Vite's dep pre-bundling cache).
 */
async function cleanWorkspace(instance: WebContainer) {
  const entries = await instance.fs.readdir("/");
  for (const entry of entries) {
    if (entry === "node_modules" || entry === ".npm") continue;
    try {
      await instance.fs.rm("/" + entry, { recursive: true });
    } catch {
      /* ignore errors on cleanup */
    }
  }
}

async function run(
  userFiles: Record<string, string>,
  template: string = "node",
  dependencies: Record<string, string> = {},
) {
  return enqueue(async () => {
    silent = false;
    try {
      const instance = await boot();

      // Kill previous server process
      if (serverProcess) {
        serverProcess.kill();
        serverProcess = null;
      }

      // Unsubscribe previous server-ready listener
      if (serverReadyUnsub) {
        serverReadyUnsub();
        serverReadyUnsub = null;
      }

      // Clean old files (keep node_modules + .vite cache for speed)
      setStatus("Preparing...");
      addLine("Cleaning workspace...", "system");
      await cleanWorkspace(instance);

      // Get scaffolding for this template
      const scaffolding = getScaffolding(template, userFiles, dependencies);

      // Build filesystem tree: user files first, then scaffolding overwrites
      const tree = assembleFileTree(template, userFiles, scaffolding);

      setStatus("Mounting files...");
      addLine("Mounting files...", "system");
      await instance.mount(tree);

      // Install dependencies (fast if warmup pre-installed common packages)
      setStatus("Installing dependencies...");
      addLine("$ npm install", "system");
      const install = await instance.spawn("npm", ["install"]);
      install.output
        .pipeTo(
          new WritableStream({
            write(data) {
              addLine(data);
            },
          }),
        )
        .catch((err: unknown) => addLine(`Output error: ${String(err)}`, "stderr"));

      const exitCode = await install.exit;
      if (exitCode !== 0) {
        addLine(`npm install failed (exit ${exitCode})`, "stderr");
        setStatus("Install failed");
        return;
      }

      // Listen for server ready
      serverReadyUnsub = instance.on("server-ready", (_port: number, url: string) => {
        addLine(`Server ready at ${url}`, "system");
        relay({ type: "wc-server-ready", url });
      });

      // Start the dev server / node process
      setStatus("Starting...");
      addLine(scaffolding.startLabel, "system");
      serverProcess = await instance.spawn(scaffolding.startCmd[0], scaffolding.startCmd.slice(1));

      // Not awaited: the dev server runs until stopped, so the pipe outlives this run.
      serverProcess.output
        .pipeTo(
          new WritableStream({
            write(data) {
              addLine(data);
            },
          }),
        )
        .catch((err: unknown) => addLine(`Output error: ${String(err)}`, "stderr"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      addLine(`Error: ${msg}`, "stderr");
      setStatus("Error");
    }
  });
}

// Listen for messages from parent
window.addEventListener("message", (event: MessageEvent) => {
  // run() reports its own failures through addLine and setStatus, so its promise is not awaited.
  if (event.data?.type === "mount") {
    void run(event.data.files, event.data.template, event.data.dependencies);
  } else if (event.data?.type === "warmup") {
    // warmup() is silent by design; a failure leaves no install cached and the next run installs.
    void warmup();
  }
});

// Signal ready to parent
window.parent.postMessage({ type: "ready" }, "*");
