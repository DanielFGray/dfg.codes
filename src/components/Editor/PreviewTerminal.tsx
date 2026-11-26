import { useEffect, useId, useRef, useState } from 'react'
import { mergeProps, useFocusRing, useMove, useSeparator } from 'react-aria'
import { Button } from 'react-aria-components'

export interface TerminalLine {
  text: string
  type: string
}

interface PreviewTerminalProps {
  lines: TerminalLine[]
  /**
   * The preview area above the terminal. Its height clamps how tall the
   * terminal can grow, so the resize range stays true as the layout changes.
   */
  measureRef: React.RefObject<HTMLDivElement | null>
}

/**
 * The preview's terminal panel: owns its open state, height, the resize handle,
 * and rendering of the output lines. The preview controller only hands it the
 * lines and the element whose height bounds the resize.
 */
export function PreviewTerminal({ lines, measureRef }: PreviewTerminalProps) {
  const [open, setOpen] = useState(true)
  const [height, setHeight] = useState(120)
  const [maxHeight, setMaxHeight] = useState(120)
  const terminalRef = useRef<HTMLDivElement>(null)
  const heightRef = useRef(height)
  const id = useId()
  const terminalId = `wc-preview-terminal-${id}`

  useEffect(() => {
    heightRef.current = height
  }, [height])

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight
    }
  }, [lines])

  // The handle between the preview and the terminal: pointer drags and arrow
  // keys both go through useMove's onMove (keyboard moves arrive as deltas of
  // ±1 per keypress, with key repeat producing a stream of them).
  const { moveProps } = useMove({
    onMoveStart() {
      document.body.style.cursor = 'row-resize'
      document.body.style.userSelect = 'none'
    },
    onMove(e) {
      const containerRect = measureRef.current?.getBoundingClientRect()
      if (!containerRect) return
      // The handle sits on top of the terminal, so the separator follows the
      // pointer: moving up (deltaY negative) grows the terminal, unlike the
      // dfg.rocks sidebar whose resized pane sits before the handle.
      const next = Math.max(40, Math.min(heightRef.current - e.deltaY, containerRect.height - 60))
      heightRef.current = next
      setHeight(next)
    },
    onMoveEnd() {
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    },
  })
  const { separatorProps } = useSeparator({ orientation: 'horizontal' })
  const { focusProps, isFocusVisible } = useFocusRing()

  // ARIA defaults an absent aria-valuemax to 100, which the terminal height
  // can exceed, so the separator reports the same max the resize clamp uses.
  // The max is layout-dependent; the observer keeps it true across drags and
  // window resizes.
  useEffect(() => {
    const container = measureRef.current
    if (!container) return
    const update = () => {
      const max = container.getBoundingClientRect().height - 60
      setMaxHeight(max)
      // A window shrink can leave the terminal taller than the new max; the
      // range must stay true without waiting for a drag to re-clamp it.
      setHeight(prev => Math.max(40, Math.min(prev, max)))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(container)
    return () => observer.disconnect()
  }, [measureRef])

  return (
    <>
      {open && (
        <div
          {...mergeProps(moveProps, separatorProps, focusProps)}
          tabIndex={0}
          aria-label="Resize terminal"
          aria-valuenow={height}
          aria-valuemin={40}
          aria-valuemax={maxHeight}
          style={{
            height: 5,
            cursor: 'row-resize',
            background: 'var(--editor-bg-subtle)',
            borderTop: '1px solid var(--editor-border)',
            flexShrink: 0,
            touchAction: 'none',
            outline: isFocusVisible ? '1px solid var(--editor-accent)' : 'none',
            outlineOffset: -1,
          }}
        />
      )}

      <Button
        aria-expanded={open}
        aria-controls={terminalId}
        onPress={() => setOpen(o => !o)}
        style={({ isFocusVisible: focused }) => ({
          display: 'flex',
          alignItems: 'center',
          width: '100%',
          background: 'var(--editor-bg-subtle)',
          border: 'none',
          borderTop: open ? 'none' : '1px solid var(--editor-border)',
          padding: '0 8px',
          height: 24,
          cursor: 'pointer',
          userSelect: 'none',
          flexShrink: 0,
          font: 'inherit',
          textAlign: 'left',
          outline: focused ? '1px solid var(--editor-accent)' : 'none',
          outlineOffset: -1,
        })}
      >
        <span style={{ color: 'var(--editor-text-muted)', fontSize: 10, marginRight: 4 }}>
          {open ? '\u25BC' : '\u25B6'}
        </span>
        <span style={{ color: 'var(--editor-text-muted)', fontSize: 11 }}>Terminal</span>
      </Button>

      {open && (
        <div
          id={terminalId}
          ref={terminalRef}
          style={{
            height: height,
            overflow: 'auto',
            background: 'var(--editor-bg-subtle)',
            padding: '4px 12px',
            fontFamily: '"Fira Code", "Cascadia Code", "JetBrains Mono", monospace',
            fontSize: 12,
            lineHeight: 1.5,
            flexShrink: 0,
          }}
        >
          {lines.map((line, i) => (
            <div
              key={i}
              style={{
                color:
                  line.type === 'stderr'
                    ? 'var(--terminal-stderr)'
                    : line.type === 'system'
                      ? 'var(--terminal-system)'
                      : 'var(--editor-text)',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
              }}
            >
              {line.text}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
