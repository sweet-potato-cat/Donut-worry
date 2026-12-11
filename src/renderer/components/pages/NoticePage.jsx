import { useEffect, useState } from 'react'
import { BiLoaderAlt } from 'react-icons/bi'
import NoticeRow from '../rows/NoticeRow'
import PageShell from './PageShell'
import Group from './Group'

const TYPE_META = [
  { key: 'exam', label: '시험' },
  { key: 'assignment', label: '과제' },
  { key: 'attendance', label: '출석' },
  { key: 'etc', label: '기타' }
]

const MODES = [
  { key: 'subject', label: '과목별' },
  { key: 'type', label: '유형별' }
]

function groupBySubject(notices) {
  const byCourse = new Map()
  for (const notice of notices) {
    const name = notice.courseName ?? '기타'
    if (!byCourse.has(name)) byCourse.set(name, [])
    byCourse.get(name).push(notice)
  }
  return Array.from(byCourse.entries())
    .sort((a, b) => a[0].localeCompare(b[0], 'ko'))
    .map(([name, items]) => ({ key: name, label: name, items }))
}

function groupByType(notices) {
  return TYPE_META.map(({ key, label }) => ({
    key,
    label,
    items: notices.filter((notice) => notice.types?.includes(key))
  })).filter((group) => group.items.length > 0)
}

export default function NoticePage() {
  const [notices, setNotices] = useState(null)
  const [mode, setMode] = useState('subject')
  const [expanded, setExpanded] = useState(() => new Set())

  const fetchNotices = () =>
    window.electron?.ipcRenderer
      .invoke('notice:list')
      .then((list) => setNotices(list ?? []))
      .catch(() => setNotices([]))

  useEffect(() => {
    fetchNotices()
  }, [])

  const switchMode = (next) => {
    if (next === mode) return
    setMode(next)
    setExpanded(new Set())
  }

  const toggle = (key) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (!next.delete(key)) next.add(key)
      return next
    })

  const groups = !notices ? [] : mode === 'subject' ? groupBySubject(notices) : groupByType(notices)
  const unread = (notices ?? []).filter((notice) => !notice.isRead).length

  return (
    <PageShell
      title="공지"
      summary={notices ? (unread > 0 ? `안 읽음 ${unread}건` : `${notices.length}건`) : null}
      category="notices"
      onRefreshed={fetchNotices}
      tools={
        <div className="segmented">
          {MODES.map((m) => (
            <button key={m.key} aria-pressed={mode === m.key} onClick={() => switchMode(m.key)}>
              {m.label}
            </button>
          ))}
        </div>
      }
    >
      {!notices ? (
        <div className="empty">
          <BiLoaderAlt size={22} className="spin" />
        </div>
      ) : groups.length === 0 ? (
        <div className="empty">공지가 없습니다</div>
      ) : (
        groups.map((group) => {
          const groupUnread = group.items.filter((notice) => !notice.isRead).length
          return (
            <Group
              key={group.key}
              name={group.label}
              open={expanded.has(group.key)}
              onToggle={() => toggle(group.key)}
              badge={
                groupUnread > 0 ? (
                  <span className="pill pill--danger">안 읽음 {groupUnread}</span>
                ) : (
                  <span className="pill">{group.items.length}</span>
                )
              }
            >
              {group.items.map((notice) => (
                <NoticeRow key={notice.noticeId} item={notice} showCourse={mode === 'type'} />
              ))}
            </Group>
          )
        })
      )}
    </PageShell>
  )
}
