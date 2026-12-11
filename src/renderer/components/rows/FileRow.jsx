import { createElement, useState } from 'react'
import { BiCloudDownload, BiLoaderAlt } from 'react-icons/bi'
import { iconForFile } from '../../utils/fileIcons'
import { cleanIpcError } from './format'

// 강의자료 한 줄. 아직 내려받지 않은 파일은 처음 누를 때 받아서 연다
export default function FileRow({ item: file, onChange }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const open = () => {
    if (busy) return
    setBusy(true)
    setError(null)
    window.electron?.ipcRenderer
      .invoke('course:openFile', { id: file.id })
      .then(() => {
        if (!file.downloaded) onChange?.({ ...file, downloaded: true })
      })
      .catch((err) => setError(cleanIpcError(err)))
      .finally(() => setBusy(false))
  }

  return (
    <div
      className="row"
      onClick={open}
      title={file.downloaded ? file.name : `${file.name} (누르면 내려받아 엽니다)`}
    >
      {createElement(iconForFile(file.name), { size: 18, className: 'row__icon' })}
      <div className="row__main">
        <div className={`row__title truncate ${file.downloaded ? '' : 'row__title--dim'}`}>
          {file.name}
        </div>
        {error && <div className="row__error truncate">{error}</div>}
      </div>
      {busy ? (
        <BiLoaderAlt size={16} className="row__trailing spin" />
      ) : (
        !file.downloaded && <BiCloudDownload size={16} className="row__trailing" />
      )}
    </div>
  )
}
