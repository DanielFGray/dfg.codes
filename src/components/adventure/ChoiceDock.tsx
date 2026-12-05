import {
  Button,
  ListBox,
  ListBoxItem,
  Popover,
  Select,
  SelectValue,
  ToggleButton,
  ToggleButtonGroup,
  type Key,
} from 'react-aria-components'
import { clsx } from 'clsx'
import { useAdventure } from './context'

/**
 * The docked choices on a phone: one pill per choice, naming its current value, that
 * opens a list of the others. Placement comes from the caller.
 */
export function ChoiceDock({ className }: { className?: string }) {
  const { dimensions, choices, setChoice, docked } = useAdventure()
  return (
    <div className={className}>
      {Object.entries(dimensions)
        .filter(([dimension]) => docked.has(dimension))
        .map(([dimension, options]) => (
          <Select
            key={dimension}
            aria-label={dimension}
            value={choices[dimension] ?? null}
            onChange={key => key != null && setChoice(dimension, String(key))}
            className="motion-safe:animate-dock-in"
          >
            <Button
              className={({ isFocusVisible }) =>
                clsx(
                  'flex items-center gap-1.5 rounded-full bg-page-bg px-3 py-2 text-sm shadow-md outline-none',
                  isFocusVisible && 'ring-2 ring-page-accent',
                )
              }
            >
              <span className="font-mono text-[0.65rem] text-page-faint">{dimension}</span>
              <SelectValue className="font-medium text-page-accent" />
              <span aria-hidden="true" className="text-page-faint">
                ▾
              </span>
            </Button>
            <Popover
              placement="top end"
              offset={8}
              className="min-w-(--trigger-width) rounded-xl border border-page-line bg-page-bg p-1 shadow-xl"
            >
              <ListBox className="outline-none">
                {options.map(option => (
                  <ListBoxItem
                    key={option}
                    id={option}
                    className={({ isSelected, isFocused }) =>
                      clsx(
                        'cursor-pointer rounded-lg px-3 py-2 text-sm outline-none',
                        isSelected ? 'font-medium text-page-accent' : 'text-page-muted',
                        isFocused && 'bg-page-line/60 text-page-strong',
                      )
                    }
                  >
                    {option}
                  </ListBoxItem>
                ))}
              </ListBox>
            </Popover>
          </Select>
        ))}
    </div>
  )
}

/** The docked choices in the article rail: each one a row of its options. */
export function RailChoices() {
  const { dimensions, choices, setChoice, docked } = useAdventure()
  const shown = Object.entries(dimensions).filter(([dimension]) => docked.has(dimension))
  if (shown.length === 0) return null
  return (
    <div className="mt-8 space-y-2">
      {shown.map(([dimension, options]) => (
        <ToggleButtonGroup
          key={dimension}
          aria-label={dimension}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[choices[dimension] ?? '']}
          onSelectionChange={(keys: Set<Key>) => {
            const [key] = keys
            if (key != null) setChoice(dimension, String(key))
          }}
          className="flex items-center gap-1 motion-safe:animate-dock-in"
        >
          <span aria-hidden="true" className="w-16 font-mono text-xs text-page-faint">
            {dimension}
          </span>
          {options.map(option => (
            <ToggleButton
              key={option}
              id={option}
              className={({ isSelected, isFocusVisible }) =>
                clsx(
                  'cursor-pointer rounded-full px-2.5 py-0.5 text-xs font-medium outline-none',
                  isSelected
                    ? 'bg-accent text-on-accent'
                    : 'text-page-muted hover:text-page-accent',
                  isFocusVisible && 'ring-2 ring-page-accent',
                )
              }
            >
              {option}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      ))}
    </div>
  )
}
