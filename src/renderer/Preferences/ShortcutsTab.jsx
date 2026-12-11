import { useEffect, useRef, useState } from 'react'
import { codeToUiohookKey, comboToLabel } from './keyCombo'

export default function ShortcutsTab() {
  const [hotkey, setHotkey] = useState(null)
  const [recording, setRecording] = useState(false)
  const [previewKeys, setPreviewKeys] = useState([])
  const pressedRef = useRef(new Set())
  const capturedRef = useRef([])

  useEffect(() => {
    window.electron?.ipcRenderer.invoke('settings:get').then((settings) => {
      setHotkey(settings?.mainHotkey ?? [])
    })
  }, [])

  useEffect(() => {
    if (!recording) return

    pressedRef.current = new Set()
    capturedRef.current = []

    const onKeyDown = (e) => {
      e.preventDefault()
      if (e.code === 'Escape' && pressedRef.current.size === 0) {
        setRecording(false)
        return
      }
      const name = codeToUiohookKey(e.code)
      if (!name) return
      pressedRef.current.add(name)
      capturedRef.current = Array.from(pressedRef.current)
      setPreviewKeys(capturedRef.current)
    }

    const onKeyUp = (e) => {
      e.preventDefault()
      const name = codeToUiohookKey(e.code)
      if (name) pressedRef.current.delete(name)

      if (pressedRef.current.size === 0 && capturedRef.current.length > 0) {
        const keys = capturedRef.current
        setRecording(false)
        window.electron?.ipcRenderer
          .invoke('settings:setMainHotkey', { keys })
          .then((saved) => setHotkey(saved))
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
    }
  }, [recording])

  const handleReset = () => {
    window.electron?.ipcRenderer
      .invoke('settings:resetMainHotkey')
      .then((saved) => setHotkey(saved))
  }

  const displayLabel = recording
    ? previewKeys.length > 0
      ? comboToLabel(previewKeys)
      : '키를 눌러주세요…'
    : comboToLabel(hotkey)

  return (
    <>
      <div className="form-group">
        <div className="form-row">
          <div className="form-row__text">
            <div>메인 도넛 열기</div>
            <div className="form-row__desc">
              누르고 있는 동안 도넛이 나타나고, 떼는 순간 선택이 확정됩니다.
            </div>
          </div>
          <button
            className={`mac-button ${recording ? 'mac-button--recording' : ''}`}
            style={{ minWidth: 120 }}
            onClick={() => {
              setPreviewKeys([])
              setRecording(true)
            }}
            disabled={hotkey === null}
          >
            {displayLabel}
          </button>
          <button className="mac-button" onClick={handleReset}>
            기본값
          </button>
        </div>
      </div>
      <div className="form-note">
        단축키 버튼을 누른 뒤 원하는 키 조합을 누르고 있다가 손을 떼면 저장됩니다. 취소하려면 Esc를
        누르세요.
      </div>
    </>
  )
}
