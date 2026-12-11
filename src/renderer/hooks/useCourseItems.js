import { useEffect, useState } from 'react'

// 한 과목의 항목(자료/과제/동영상)을 불러온다. 반환: { items, loading, setItems }
export function useCourseItems(channel, courseName) {
  const [state, setState] = useState({ key: null, items: [] })
  const key = `${channel}:${courseName}`

  useEffect(() => {
    let cancelled = false
    window.electron?.ipcRenderer
      .invoke(channel, { courseName })
      .then((list) => {
        if (!cancelled) setState({ key, items: list ?? [] })
      })
      .catch(() => {
        if (!cancelled) setState({ key, items: [] })
      })
    return () => {
      cancelled = true
    }
  }, [channel, courseName, key])

  const setItems = (updater) =>
    setState((prev) => ({
      ...prev,
      items: typeof updater === 'function' ? updater(prev.items) : updater
    }))

  return { items: state.key === key ? state.items : [], loading: state.key !== key, setItems }
}
