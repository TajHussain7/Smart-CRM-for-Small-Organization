import { useState } from 'react'

const storageKey = 'smart-crm-theme'
const themes = ['Blue', 'Teal', 'Violet']

function readTheme() {
  try {
    const saved = localStorage.getItem(storageKey)
    if (themes.includes(saved)) return saved
  } catch {
    // Private browsing may block storage.
  }
  return 'Blue'
}

document.documentElement.dataset.theme = readTheme()

export default function ThemePicker() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme)

  function changeTheme(event) {
    const next = event.target.value
    setTheme(next)
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(storageKey, next)
    } catch {
      // Keep the chosen palette for this page even without storage.
    }
  }

  return (
    <label className="crm-theme" title="Change theme">
      <span aria-hidden="true" />
      <select aria-label="Color theme" value={theme} onChange={changeTheme}>
        {themes.map(name => <option key={name}>{name}</option>)}
      </select>
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </label>
  )
}
