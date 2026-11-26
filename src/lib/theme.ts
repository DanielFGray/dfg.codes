/**
 * Dark mode: the `dark` class on <html>, persisted in `localStorage.isDarkMode`. A stored
 * choice wins; with none stored, the system preference decides. The choice is stored only
 * when it differs from the system preference, so following the system stays the default.
 */

/**
 * Sets the `dark` class from the stored choice or the system preference. It runs before
 * first paint as an inline script (see `noFlashScript`) and again on hydration, so it must
 * not reference anything outside its own body.
 */
export function syncDarkMode(): void {
  const stored = window.localStorage.isDarkMode
  const isDarkMode =
    stored === 'true' ||
    (stored == null && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', isDarkMode)
}

/** The inline <script> body that applies the theme before first paint. */
export const noFlashScript = `(${syncDarkMode.toString()})()`

/** Flips the theme and stores the choice. Transitions are off for one tick so nothing animates between themes. */
export function toggleDarkMode(): void {
  const root = document.documentElement
  root.classList.add('[&_*]:!transition-none')
  window.setTimeout(() => root.classList.remove('[&_*]:!transition-none'), 0)

  const isSystemDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches
  const isDarkMode = root.classList.toggle('dark')
  if (isDarkMode === isSystemDarkMode) {
    delete window.localStorage.isDarkMode
  } else {
    window.localStorage.isDarkMode = isDarkMode
  }
}
