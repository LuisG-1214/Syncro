import { useEffect, useState } from 'react'

export type ThemePref = 'system' | 'light' | 'dark'
const KEY = 'syncro:theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')

export const getPref = (): ThemePref => (localStorage.getItem(KEY) as ThemePref) || 'system'
const resolve = (p: ThemePref) => (p === 'system' ? (media.matches ? 'dark' : 'light') : p)

// Mesmo código do script inline do index.html (que roda antes do React para não piscar).
export function applyTheme(p: ThemePref = getPref()) {
  const dark = resolve(p) === 'dark'
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111827' : '#4f46e5')
}

const listeners = new Set<() => void>()
media.addEventListener('change', () => {
  if (getPref() === 'system') applyTheme()
  listeners.forEach((l) => l())
})

export function useTheme() {
  const [pref, setPrefState] = useState<ThemePref>(getPref)
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force((n) => n + 1)
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }, [])

  const setPref = (p: ThemePref) => {
    localStorage.setItem(KEY, p)
    applyTheme(p)
    setPrefState(p)
    listeners.forEach((l) => l())
  }

  return { pref, resolved: resolve(pref), setPref }
}
