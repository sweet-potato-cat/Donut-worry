import { useEffect, useRef, useState } from 'react'
import { BiRefresh, BiCheckCircle, BiErrorCircle } from 'react-icons/bi'
import { onIpc } from '../../utils/ipc'

// 페이지 머리말 오른쪽의 새로고침 버튼. 클릭하면 "전체 새로고침"/"OOO만 새로고침" 중 고를 수
// 있는 팝업이 뜬다. 4개 메뉴(강의자료/과제/동영상/공지) 페이지가 이 컴포넌트를
// 그대로 재사용하며, category로 자신의 몫만 구분한다.
// 동기화는 백엔드에 카테고리별로 하나만 동시에 돌 수 있어(courses.js의 syncState),
// 다른 카테고리가 진행 중일 땐 버튼을 눌러도 아무 일도 안 일어나는 것처럼 보이지
// 않도록 otherSyncing으로 구분해 비활성화한다
export default function SyncButton({ category, label, onRefreshed }) {
  const [syncing, setSyncing] = useState(false)
  const [otherSyncing, setOtherSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState(null) // { type: 'success' | 'error', text }
  const [menuOpen, setMenuOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    window.electron?.ipcRenderer.invoke('course:syncStatus').then((state) => {
      if (!state?.running) return
      if (state.category === category || state.category === 'all') {
        setSyncing(true)
      } else {
        setOtherSyncing(true)
      }
    })

    const handler = (_e, event) => {
      const matches = event.category === category || event.category === 'all'

      if (!matches) {
        setOtherSyncing(event.type === 'start')
        return
      }

      if (event.type === 'start') {
        setSyncing(true)
        setSyncMessage(null)
      } else if (event.type === 'done') {
        setSyncing(false)
        if (event.success) {
          setSyncMessage({ type: 'success', text: '새로고침 완료!' })
          onRefreshed?.()
        } else {
          setSyncMessage({ type: 'error', text: event.error ?? '새로고침에 실패했습니다' })
        }
      }
    }
    return onIpc('course:syncEvent', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category])

  useEffect(() => {
    if (!syncMessage) return
    // 성공 알림은 요청대로 1초만, 실패는 내용을 읽을 시간을 더 준다
    const duration = syncMessage.type === 'success' ? 1000 : 4000
    const timer = setTimeout(() => setSyncMessage(null), duration)
    return () => clearTimeout(timer)
  }, [syncMessage])

  useEffect(() => {
    if (!menuOpen) return
    const handleOutside = (e) => {
      if (!containerRef.current?.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [menuOpen])

  const disabled = syncing || otherSyncing

  const runSync = (targetCategory) => {
    setMenuOpen(false)
    if (disabled) return
    window.electron?.ipcRenderer.invoke('course:sync', { category: targetCategory })
  }

  return (
    <div ref={containerRef} className="sync">
      {syncMessage && (
        <div
          className={`sync__message truncate ${syncMessage.type === 'error' ? 'sync__message--error' : ''}`}
          title={syncMessage.text}
        >
          {syncMessage.type === 'success' ? (
            <BiCheckCircle size={14} />
          ) : (
            <BiErrorCircle size={14} />
          )}
          {syncMessage.text}
        </div>
      )}

      <button
        className="sync__button"
        onClick={() => setMenuOpen((open) => !open)}
        disabled={disabled}
        title={disabled ? '새로고침 중…' : '새로고침'}
      >
        <BiRefresh size={18} className={disabled ? 'spin' : undefined} />
      </button>

      {menuOpen && (
        <div className="sync__menu">
          <button onClick={() => runSync('all')}>전체 새로고침</button>
          <button onClick={() => runSync(category)}>{label}만 새로고침</button>
        </div>
      )}
    </div>
  )
}
