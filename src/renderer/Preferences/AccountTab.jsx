import { useEffect, useState } from 'react'

export default function AccountTab() {
  const [status, setStatus] = useState(null)
  const [id, setId] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState(null)
  const [session, setSession] = useState(null)
  const [sessionBusy, setSessionBusy] = useState(false)

  const runSessionAction = (channel) => {
    setSessionBusy(true)
    window.electron?.ipcRenderer
      .invoke(channel)
      .then((s) => setSession(s))
      .finally(() => setSessionBusy(false))
  }

  const refreshStatus = () => {
    window.electron?.ipcRenderer.invoke('credentials:get').then((s) => setStatus(s))
  }

  useEffect(() => {
    refreshStatus()
    window.electron?.ipcRenderer.invoke('auth:status').then((s) => setSession(s))
  }, [])

  const handleSave = () => {
    setMessage(null)
    window.electron?.ipcRenderer
      .invoke('credentials:save', { id, password })
      .then((s) => {
        setStatus(s)
        setPassword('')
        setMessage({ type: 'success', text: '저장했어요' })
      })
      .catch((err) => setMessage({ type: 'error', text: err.message ?? '저장에 실패했어요' }))
  }

  const handleClear = () => {
    setMessage(null)
    window.electron?.ipcRenderer.invoke('credentials:clear').then((s) => {
      setStatus(s)
      setId('')
      setPassword('')
      setMessage({ type: 'success', text: '삭제했어요' })
    })
  }

  const isError = message?.type === 'error' || status?.corrupted
  const credentialNote =
    message?.text ??
    (status?.hasCredentials
      ? `저장됨: ${status.id}`
      : status?.corrupted
        ? '저장된 계정 정보를 읽을 수 없습니다. 다시 저장해 주세요.'
        : null)

  return (
    <>
      <div className="form-group">
        <div className="form-row">
          <div className="form-row__text">
            <div>e-campus 로그인</div>
            <div className="form-row__desc">
              <span className={`status-dot ${session?.loggedIn ? 'status-dot--on' : ''}`} />
              {session === null ? '확인 중…' : session.loggedIn ? '로그인됨' : '로그인 안 됨'}
            </div>
          </div>
          <button
            className="mac-button"
            onClick={() => runSessionAction(session?.loggedIn ? 'auth:logout' : 'auth:login')}
            disabled={session === null || sessionBusy}
          >
            {session?.loggedIn ? '로그아웃' : '로그인…'}
          </button>
        </div>
      </div>
      <div className="form-note">한 번 로그인하면 앱을 껐다 켜도 로그인이 유지됩니다.</div>

      <div className="form-header">자동 로그인</div>
      <div className="form-group">
        <div className="form-row">
          <div className="form-row__text">아이디</div>
          <input
            className="mac-input"
            style={{ width: 220 }}
            type="text"
            placeholder={status?.hasCredentials ? status.id : '학번 또는 아이디'}
            value={id}
            onChange={(e) => setId(e.target.value)}
          />
        </div>
        <div className="form-row">
          <div className="form-row__text">비밀번호</div>
          <input
            className="mac-input"
            style={{ width: 220 }}
            type="password"
            placeholder={status?.hasCredentials ? '••••••••' : '비밀번호'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="form-row">
          <div className={`form-row__text form-row__desc ${isError ? 'form-note--danger' : ''}`}>
            {credentialNote}
          </div>
          <button className="mac-button" onClick={handleClear} disabled={!status?.hasCredentials}>
            삭제
          </button>
          <button
            className="mac-button mac-button--primary"
            onClick={handleSave}
            disabled={!id || !password}
          >
            저장
          </button>
        </div>
      </div>
      <div className="form-note">
        계정을 저장해 두면 로그인이 만료돼도 로그인 창 없이 자동으로 다시 로그인합니다. 비밀번호는
        이 기기의 키체인으로 암호화해 저장하며 다른 곳으로 전송하지 않습니다.
      </div>
    </>
  )
}
