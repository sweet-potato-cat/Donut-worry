import { createElement, useState } from 'react'
import { BiCloudDownload, BiLoaderAlt } from 'react-icons/bi'
import { iconForFile } from '../../utils/fileIcons'

// 강의자료 한 줄. 아직 내려받지 않은 파일은 처음 누를 때 받아서 연다
export default function CourseFileRow({ file, onDownloaded }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const open = () => {
    if (busy) return
    setBusy(true)
    setError(null)
    window.electron?.ipcRenderer
      .invoke('course:openFile', { id: file.id })
      .then(() => {
        if (!file.downloaded) onDownloaded?.(file.id)
      })
      .catch((err) => {
        // ipcRenderer.invoke는 메인 쪽 오류 메시지 앞에 호출 정보를 덧붙인다
        setError(
          String(err.message ?? err).replace(
            /^Error invoking remote method '[^']+': (Error: )?/,
            ''
          )
        )
      })
      .finally(() => setBusy(false))
  }

  return (
    <div
      onClick={open}
      title={error ?? (file.downloaded ? file.name : `${file.name} (누르면 내려받아 엽니다)`)}
      style={rowStyle}
      onMouseEnter={(e) => (e.currentTarget.style.background = '#f7f7f7')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      {createElement(iconForFile(file.name), {
        size: 18,
        color: '#999',
        style: { flexShrink: 0 }
      })}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ ...nameStyle, color: file.downloaded ? '#3a3a3a' : '#8a8a8a' }}>
          {file.name}
        </div>
        {error && <div style={errorStyle}>{error}</div>}
      </div>
      {busy ? (
        <BiLoaderAlt
          size={16}
          color="#bbb"
          style={{ flexShrink: 0, animation: 'spin 0.8s linear infinite' }}
        />
      ) : (
        !file.downloaded && <BiCloudDownload size={16} color="#bbb" style={{ flexShrink: 0 }} />
      )}
    </div>
  )
}

const rowStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 10px',
  borderRadius: 10,
  cursor: 'pointer',
  transition: 'background 0.1s ease'
}

const nameStyle = {
  fontSize: 13,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap'
}

const errorStyle = {
  marginTop: 2,
  fontSize: 11,
  color: '#e05656',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap'
}
