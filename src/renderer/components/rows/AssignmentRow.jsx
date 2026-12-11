import { formatDateTime } from './format'

function statusOf(assignment) {
  if (assignment.submissionStatus === 'submitted') {
    return assignment.late
      ? { label: '지각 제출', tone: 'warn' }
      : { label: '제출완료', tone: 'ok' }
  }
  if (assignment.isOverdue || assignment.missing) return { label: '기한초과', tone: 'danger' }
  return { label: '미제출', tone: 'accent' }
}

export default function AssignmentRow({ item }) {
  const status = statusOf(item)
  const open = () => window.electron?.ipcRenderer.invoke('assignment:open', { url: item.htmlUrl })

  return (
    <div className="row" onClick={open} title={item.title}>
      <div className="row__main">
        <div className="row__title truncate">{item.title}</div>
        <div className="row__meta">
          <span>{formatDateTime(item.dueAt, '마감일 없음')}</span>
          {typeof item.pointsPossible === 'number' && <span>· {item.pointsPossible}점</span>}
        </div>
      </div>
      <span className={`pill pill--${status.tone}`}>{status.label}</span>
    </div>
  )
}
