import { useEffect, useState } from 'react'

export default function GeneralTab() {
  const [openAtLogin, setOpenAtLogin] = useState(null)

  useEffect(() => {
    window.electron?.ipcRenderer.invoke('settings:getLoginItem').then((s) => {
      setOpenAtLogin(!!s?.openAtLogin)
    })
  }, [])

  const handleToggle = () => {
    if (openAtLogin === null) return
    const next = !openAtLogin
    setOpenAtLogin(next)
    window.electron?.ipcRenderer.invoke('settings:setLoginItem', { enabled: next })
  }

  return (
    <div className="form-group">
      <div className="form-row">
        <div className="form-row__text">
          <div>로그인 시 자동 실행</div>
          <div className="form-row__desc">맥을 켜면 도넛 워리가 자동으로 실행됩니다.</div>
        </div>
        <button
          className="mac-switch"
          onClick={handleToggle}
          disabled={openAtLogin === null}
          role="switch"
          aria-checked={!!openAtLogin}
          aria-label="로그인 시 자동 실행"
        />
      </div>
    </div>
  )
}
