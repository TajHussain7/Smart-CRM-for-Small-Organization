import { useEffect, useState } from 'react'
import { request } from '../api/client'

export function useSubscription() {
  const [state, setState] = useState({})
  const [version, reload] = useState(0)
  useEffect(() => {
    let active = true
    const load = () => request('/subscriptions/me')
      .then(data => { if (active) setState({ data }) })
      .catch(error => { if (active) setState({ error: error.message }) })
    load()
    window.addEventListener('focus', load)
    const timer = setInterval(load, 60000)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('focus', load)
    }
  }, [version])
  return { ...state, refresh: () => reload(v => v + 1) }
}
