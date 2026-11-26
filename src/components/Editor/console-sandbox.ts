import { serializeValues } from "./console-values";

/**
 * How long one run may take before its worker is terminated.
 * Long enough for a heavy synchronous computation in an article, short enough that a
 * runaway loop shows a result while the reader is still looking.
 */
export const RUN_TIMEOUT_MS = 2000;

/** Lines one run may post to the page; the rest are dropped behind one notice. */
const MAX_LINES = 500;

/**
 * Message from the page to the sandbox iframe: run this code.
 * `run` is echoed on every reply so the page can drop messages from a superseded run.
 */
export interface RunRequest {
  type: "run";
  run: number;
  code: string;
}

/**
 * The document of the sandbox iframe. The page mounts it as
 * `<iframe sandbox="allow-scripts" srcdoc=…>` and never adds `allow-same-origin`, so the
 * document and its worker have an opaque origin. Code in them cannot read the page's DOM,
 * cookies or storage, and its requests go out as cross-site and carry no cookies of the
 * page (the session cookie is SameSite=Lax).
 *
 * The iframe's main thread only manages a worker: each run starts one worker, which
 * evaluates the reader's code, and the main thread terminates it when it finishes or when
 * RUN_TIMEOUT_MS passes. A worker keeps the iframe's main thread, and so the timeout,
 * responsive however the code loops. This document is the only place that evaluates
 * reader code, in the worker's `new Function` below. It sits inside a string, so the
 * page's own code never evaluates anything.
 *
 * The worker source and the iframe script are strings, not modules, because a document
 * with an opaque origin cannot load the page's scripts. Keep them free of backticks, and
 * double each backslash, because they sit inside template literals.
 */
export const sandboxSrcdoc = `<!doctype html>
<meta charset="utf-8">
<script>
'use strict'
const TIMEOUT_MS = ${RUN_TIMEOUT_MS}
const MAX_LINES = ${MAX_LINES}
const LEVELS = ['log', 'warn', 'error']

const workerSource = [
  'const serializeValues = (' + ${JSON.stringify(serializeValues.toString())} + ')',
  'self.onmessage = (event) => {',
  '  const send = (level, args) => self.postMessage({ type: "line", level, values: serializeValues(args) })',
  '  const fakeConsole = {',
  '    log: (...args) => send("log", args),',
  '    info: (...args) => send("log", args),',
  '    warn: (...args) => send("warn", args),',
  '    error: (...args) => send("error", args),',
  '  }',
  '  try {',
  '    new Function("console", event.data)(fakeConsole)',
  '  } catch (err) {',
  '    send("error", [String(err)])',
  '  }',
  '  self.postMessage({ type: "done" })',
  '}',
].join('\\n')
const workerUrl = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }))

let current = null // { run, worker, timer, lines }

function stop() {
  if (!current) return
  clearTimeout(current.timer)
  current.worker.terminate()
  current = null
}

function toPage(message) {
  parent.postMessage(message, '*')
}

function start(run, code) {
  stop()
  const worker = new Worker(workerUrl)
  const state = { run, worker, lines: 0, timer: 0 }
  current = state
  state.timer = setTimeout(() => {
    if (current !== state) return
    stop()
    toPage({ type: 'timeout', run })
  }, TIMEOUT_MS)
  worker.onmessage = (event) => {
    if (current !== state) return
    const data = event.data
    if (data && data.type === 'done') {
      stop()
      toPage({ type: 'done', run })
      return
    }
    // The worker runs reader code, so anything it posts is untrusted: forward only
    // well-formed lines, and only up to the cap.
    if (!data || data.type !== 'line' || !LEVELS.includes(data.level) || !Array.isArray(data.values)) return
    if (state.lines > MAX_LINES) return
    state.lines++
    if (state.lines > MAX_LINES) {
      toPage({ type: 'line', run, level: 'warn', values: ['Output truncated after ' + MAX_LINES + ' lines'] })
      return
    }
    toPage({ type: 'line', run, level: data.level, values: data.values })
  }
  worker.onerror = (event) => {
    if (current !== state) return
    event.preventDefault()
    stop()
    toPage({ type: 'line', run, level: 'error', values: [String(event.message)] })
    toPage({ type: 'done', run })
  }
  worker.postMessage(code)
}

addEventListener('message', (event) => {
  if (event.source !== parent) return
  const request = event.data
  if (!request || request.type !== 'run' || typeof request.run !== 'number' || typeof request.code !== 'string') return
  start(request.run, request.code)
})
</script>`;
