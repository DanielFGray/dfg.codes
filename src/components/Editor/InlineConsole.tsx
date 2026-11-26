import { useState, useEffect, useRef, useCallback } from "react";
import { ObjectInspector } from "react-inspector";
import { inspectorTheme } from "./theme";
import { parseSandboxMessage, reviveWire, type ConsoleLevel } from "./console-values";
import { RUN_TIMEOUT_MS, sandboxSrcdoc, type RunRequest } from "./console-sandbox";

interface ConsoleLine {
  values: unknown[];
  type: ConsoleLevel;
}

interface InlineConsoleProps {
  code: string;
  autorun: boolean;
  horizontal?: boolean;
}

const lineBackground = {
  log: "transparent",
  warn: "var(--console-warn-bg)",
  error: "var(--console-error-bg)",
};

export function InlineConsole({ code, autorun, horizontal }: InlineConsoleProps) {
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const frameLoadedRef = useRef(false);
  // The run in flight. `lines` collects its output; the console shows it once the run
  // ends, so a re-run replaces the old output in one step.
  const runRef = useRef<{ id: number; code: string; lines: ConsoleLine[] }>({
    id: 0,
    code: "",
    lines: [],
  });
  // The code the last run executed, so a re-run is scheduled only for a code change
  // after the first run — never for the run itself.
  const lastRunCodeRef = useRef<string | null>(null);

  const postRun = useCallback(() => {
    const request: RunRequest = { type: "run", run: runRef.current.id, code: runRef.current.code };
    // The iframe's origin is opaque, so "*" is the only target origin that reaches it.
    frameRef.current?.contentWindow?.postMessage(request, "*");
  }, []);

  const execute = useCallback(() => {
    runRef.current = { id: runRef.current.id + 1, code, lines: [] };
    lastRunCodeRef.current = code;
    // Before the iframe has loaded, onLoad sends the latest run.
    if (frameLoadedRef.current) postRun();
  }, [code, postRun]);

  // Take messages from our own iframe only; ignore any other window, and any message
  // that is not from the current run.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      const message = parseSandboxMessage(event.data);
      const run = runRef.current;
      if (!message || message.run !== run.id) return;
      switch (message.type) {
        case "line":
          run.lines.push({ type: message.level, values: message.values.map(reviveWire) });
          break;
        case "timeout":
          run.lines.push({
            type: "error",
            values: [
              `Timed out: the code ran longer than ${RUN_TIMEOUT_MS / 1000} s and was stopped`,
            ],
          });
          setLines(run.lines);
          break;
        case "done":
          setLines(run.lines);
          break;
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Auto-run on mount
  useEffect(() => {
    if (autorun) execute();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-run on a code change after the first run (debounced). A run must not schedule
  // another run: only code that differs from what the last run executed does.
  useEffect(() => {
    if (lastRunCodeRef.current === null || lastRunCodeRef.current === code) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(execute, 400);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [code, execute]);

  return (
    <div
      style={{
        background: "var(--editor-bg-subtle)",
        ...(horizontal
          ? { borderLeft: "1px solid var(--editor-border)", flex: 1, minWidth: 0, overflow: "auto" }
          : { borderTop: "1px solid var(--editor-border)", flexShrink: 0 }),
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Runs the reader's code in a worker. Never add allow-same-origin: it would give the
          reader's code this page's cookies, storage and DOM. */}
      <iframe
        ref={frameRef}
        title="Console sandbox"
        aria-hidden="true"
        tabIndex={-1}
        sandbox="allow-scripts"
        srcDoc={sandboxSrcdoc}
        onLoad={() => {
          frameLoadedRef.current = true;
          if (runRef.current.id > 0) postRun();
        }}
        style={{ display: "none" }}
      />

      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 8px",
          height: 28,
          borderBottom: lines.length ? "1px solid var(--editor-border)" : "none",
        }}
      >
        <span style={{ color: "var(--editor-text-muted)", fontSize: 11 }}>Console</span>
        <button
          onClick={execute}
          style={{
            padding: "2px 10px",
            fontSize: 11,
            fontFamily: "system-ui, sans-serif",
            background: "var(--editor-accent)",
            color: "var(--color-on-accent)",
            border: "none",
            borderRadius: 3,
            cursor: "pointer",
          }}
        >
          Run
        </button>
      </div>

      {/* Output */}
      {lines.length > 0 && (
        <div
          style={{
            padding: "4px 0",
            fontFamily: '"Fira Code", "Cascadia Code", "JetBrains Mono", monospace',
            fontSize: 12,
            lineHeight: 1.5,
            maxHeight: 200,
            overflow: "auto",
          }}
        >
          {lines.map((line, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                gap: 8,
                alignItems: "flex-start",
                padding: "1px 12px",
                background: lineBackground[line.type],
                borderBottom: "1px solid var(--console-line-border)",
              }}
            >
              {line.values.map((val, j) => (
                <ObjectInspector key={j} data={val} theme={inspectorTheme as unknown as string} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
