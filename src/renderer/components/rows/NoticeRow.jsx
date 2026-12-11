import { BiPin } from 'react-icons/bi'
import { formatDateTime } from './format'

export default function NoticeRow({ item, showCourse }) {
  const open = () => window.electron?.ipcRenderer.invoke('notice:open', { url: item.htmlUrl })
  const meta = [showCourse ? item.courseName : null, formatDateTime(item.postedAt)].filter(Boolean)

  return (
    <div className="row" onClick={open} title={item.title}>
      <div className="row__main">
        <div
          className={`row__title truncate ${item.isRead ? 'row__title--dim' : 'row__title--strong'}`}
        >
          {item.title}
        </div>
        <div className="row__meta">{meta.join(' · ')}</div>
      </div>
      {item.isPinned && <BiPin size={15} className="row__trailing" />}
    </div>
  )
}
