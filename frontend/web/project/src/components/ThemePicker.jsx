import { useState } from 'react'

const storageKey = 'smart-crm-theme'
const themes = ['Blue', 'Teal', 'Violet', 'Rose', 'Forest', 'Copper', 'Indigo', 'Slate']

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
    <div className="crm-palette" role="radiogroup" aria-labelledby="theme-title">
      {themes.map(name => (
        <label key={name} data-swatch={name}>
          <input
            type="radio"
            name="crm-theme"
            value={name}
            checked={theme === name}
            onChange={changeTheme}
          />
          <span className="palette-chip">
            <span className="palette-dot" aria-hidden="true">
              {theme === name && (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="m3 8 3 3 7-7" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
            {name}
          </span>
        </label>
      ))}
    </div>
  )
}
