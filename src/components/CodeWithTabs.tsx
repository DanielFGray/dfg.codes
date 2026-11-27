import { Block, HighlightedCodeBlock, parseProps } from 'codehike/blocks'
import { Pre, type HighlightedCode } from 'codehike/code'
import { Tabs, TabList, Tab, TabPanel } from 'react-aria-components'
import { z } from 'zod/v4'
import { useMemo } from 'react'
import { focus } from './focus'
import { mark } from './mark'

// The MDX plugin highlights each tab's code at build time (`syntaxHighlighting` in
// vite.config.ts), so the server HTML holds the highlighted panel.
const Schema = Block.extend({ tabs: z.array(HighlightedCodeBlock) })

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function CodeWithTabs(props: any) {
  const { tabs } = useMemo(() => parseProps(props, Schema) as { tabs: HighlightedCode[] }, [props])
  const firstId = tabs[0]?.meta || '0'

  return (
    <Tabs
      defaultSelectedKey={firstId}
      style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--editor-border)' }}
    >
      <TabList
        aria-label="Code files"
        style={{
          display: 'flex',
          background: 'var(--editor-bg-subtle)',
          borderBottom: '1px solid var(--editor-border)',
          overflow: 'auto',
        }}
      >
        {tabs.map(tab => (
          <Tab
            key={tab.meta}
            id={tab.meta}
            style={({ isSelected }) => ({
              padding: '6px 16px',
              fontSize: 13,
              fontFamily: 'system-ui, sans-serif',
              background: isSelected ? 'var(--editor-bg)' : 'transparent',
              color: isSelected ? 'var(--editor-text)' : 'var(--editor-text-faint)',
              border: 'none',
              borderBottom: isSelected ? '2px solid var(--editor-accent)' : '2px solid transparent',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              outline: 'none',
            })}
          >
            {tab.meta}
          </Tab>
        ))}
      </TabList>
      {tabs.map(tab => (
        <TabPanel
          key={tab.meta}
          id={tab.meta}
          style={{ background: 'var(--editor-bg)', outline: 'none' }}
        >
          <Pre code={tab} handlers={[focus, mark]} className="overflow-auto p-4" />
        </TabPanel>
      ))}
    </Tabs>
  )
}
