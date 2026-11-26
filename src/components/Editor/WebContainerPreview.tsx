import { useEffect, useId, useRef, useState, useCallback } from 'react'
import type { NormalizedFiles } from './types'
import { PreviewTerminal, type TerminalLine } from './PreviewTerminal'

interface WebContainerPreviewProps {
  files: NormalizedFiles
  template?: string
  dependencies?: Record<string, string>
}

// ── Singleton hidden iframe: boots WebContainer once, never moves in DOM ──
let sharedIframe: HTMLIFrameElement | null = null
let iframeReady = false
let pendingMessage: unknown = null

function ensureIframe(): HTMLIFrameElement {
  if (!sharedIframe) {
    sharedIframe = document.createElement('iframe')
    sharedIframe.src = '/node-preview.html'
    sharedIframe.title = 'WebContainer Runtime'
    Object.assign(sharedIframe.style, {
      position: 'fixed',
      width: '0',
      height: '0',
      border: 'none',
      opacity: '0',
      pointerEvents: 'none',
    })
    document.body.appendChild(sharedIframe)

    window.addEventListener('message', event => {
      if (event.data?.type === 'ready') {
        iframeReady = true
        if (pendingMessage) {
          sharedIframe?.contentWindow?.postMessage(pendingMessage, '*')
          pendingMessage = null
        } else {
          sharedIframe?.contentWindow?.postMessage({ type: 'warmup' }, '*')
        }
      }
    })
  }
  return sharedIframe
}

function postToIframe(msg: unknown) {
  ensureIframe()
  if (iframeReady && sharedIframe?.contentWindow) {
    sharedIframe.contentWindow.postMessage(msg, '*')
  } else {
    pendingMessage = msg
  }
}

// Pre-warm: create iframe eagerly so WebContainer boots while user reads
if (typeof window !== 'undefined') {
  setTimeout(ensureIframe, 100)
}

// ── Takeover coordination ──
const TAKEOVER_EVENT = 'wc-preview-takeover'

interface EditorEntry {
  el: React.RefObject<HTMLDivElement | null>
  run: React.RefObject<() => void>
  isRunning: React.RefObject<boolean>
}
const editors = new Map<string, EditorEntry>()

function runMostVisible() {
  let bestId: string | null = null
  let bestRatio = 0
  for (const [id, entry] of editors) {
    if (entry.isRunning.current) continue
    const el = entry.el.current
    if (!el) continue
    const rect = el.getBoundingClientRect()
    if (rect.height === 0) continue
    const visible = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0))
    const ratio = visible / rect.height
    if (ratio > bestRatio) {
      bestRatio = ratio
      bestId = id
    }
  }
  if (bestId !== null && bestRatio >= 0.2) {
    editors.get(bestId)?.run.current?.()
  }
}

export function WebContainerPreview({
  files,
  template = 'node',
  dependencies,
}: WebContainerPreviewProps) {
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState('')
  const [lines, setLines] = useState<TerminalLine[]>([])
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const id = useId()

  // Refs the module-level `editors` map and event listeners read. They are published
  // after commit in the effects below, so render itself stays pure.
  const filesRef = useRef(files)
  const runningRef = useRef(false)
  const handleRunRef = useRef<() => void>(() => {})
  const unloadRef = useRef<() => void>(() => {})

  const sendFiles = useCallback(() => {
    const plain: Record<string, string> = {}
    for (const [path, fileData] of Object.entries(filesRef.current)) {
      plain[path] = fileData.code
    }
    postToIframe({ type: 'mount', files: plain, template, dependencies })
  }, [template, dependencies])

  useEffect(() => {
    filesRef.current = files
  }, [files])

  useEffect(() => {
    runningRef.current = running
  }, [running])

  // Publish the run/unload handlers after commit. The module's `runMostVisible` and
  // the takeover listener call them, so they must read the latest props through these
  // refs rather than close over a single render.
  useEffect(() => {
    handleRunRef.current = () => {
      window.dispatchEvent(new CustomEvent(TAKEOVER_EVENT, { detail: id }))
      setStatus('Booting...')
      setLines([])
      setPreviewUrl(null)
      setRunning(true)
      sendFiles()
    }
    unloadRef.current = () => {
      setRunning(false)
      setStatus('')
      setLines([])
      setPreviewUrl(null)
    }
  }, [id, sendFiles])

  useEffect(() => {
    editors.set(id, { el: rootRef, run: handleRunRef, isRunning: runningRef })
    return () => {
      editors.delete(id)
    }
  }, [id])

  useEffect(() => {
    if (!running) return
    function onMessage(event: MessageEvent) {
      const data = event.data
      if (!data) return
      switch (data.type) {
        case 'wc-status':
          setStatus(data.text)
          break
        case 'wc-terminal':
          setLines(prev => [...prev.slice(-199), { text: data.text, type: data.lineType }])
          break
        case 'wc-server-ready':
          setPreviewUrl(data.url)
          setStatus('')
          break
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [running])

  function handleRun() {
    handleRunRef.current()
  }

  useEffect(() => {
    function onTakeover(e: Event) {
      if ((e as CustomEvent).detail !== id && runningRef.current) {
        unloadRef.current()
      }
    }
    window.addEventListener(TAKEOVER_EVENT, onTakeover)
    return () => window.removeEventListener(TAKEOVER_EVENT, onTakeover)
  }, [id])

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const timers: ReturnType<typeof setTimeout>[] = []
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.5 && !runningRef.current) {
          timers.push(
            setTimeout(() => {
              if (!runningRef.current) runMostVisible()
            }, 300),
          )
        }
        if (entry.intersectionRatio < 0.1 && runningRef.current) {
          unloadRef.current()
          timers.push(setTimeout(runMostVisible, 50))
        }
      },
      { threshold: [0.1, 0.5] },
    )
    observer.observe(el)
    return () => {
      observer.disconnect()
      // Cancel any run scheduled by the observer; otherwise a deferred run fires
      // after this preview unmounts or a re-run supersedes it.
      for (const timer of timers) clearTimeout(timer)
    }
  }, [])

  return (
    <div
      ref={rootRef}
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--editor-bg-subtle)',
        borderLeft: '1px solid var(--editor-border)',
        minHeight: 0,
        minWidth: 0,
      }}
    >
      {!running ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <button
            onClick={handleRun}
            style={{
              padding: '8px 20px',
              fontSize: 13,
              fontFamily: 'system-ui, sans-serif',
              background: 'var(--editor-accent)',
              color: 'var(--color-on-accent)',
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            Run
          </button>
        </div>
      ) : (
        <>
          <div ref={containerRef} style={{ flex: 1, position: 'relative', minHeight: 0 }}>
            {previewUrl ? (
              <iframe
                src={previewUrl}
                title="Preview"
                style={{ width: '100%', height: '100%', border: 'none', background: '#fff' }}
              />
            ) : (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  color: 'var(--editor-text-muted)',
                  fontSize: 13,
                }}
              >
                {status || 'Loading...'}
              </div>
            )}
          </div>

          <PreviewTerminal lines={lines} measureRef={containerRef} />
        </>
      )}
    </div>
  )
}
