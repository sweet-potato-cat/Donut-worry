import { useEffect, useState } from 'react'
import { BiTrash, BiPlus } from 'react-icons/bi'

// value는 Date.getDay()와 동일한 규칙(0=일 ~ 6=토), 표시 순서만 월요일부터
const DAY_OPTIONS = [
  { value: 1, label: '월' },
  { value: 2, label: '화' },
  { value: 3, label: '수' },
  { value: 4, label: '목' },
  { value: 5, label: '금' },
  { value: 6, label: '토' },
  { value: 0, label: '일' }
]

function dayLabel(day) {
  return DAY_OPTIONS.find((d) => d.value === day)?.label ?? '?'
}

function sortEntries(entries) {
  const order = DAY_OPTIONS.map((d) => d.value)
  return [...entries].sort((a, b) => {
    const dayDiff = order.indexOf(a.day) - order.indexOf(b.day)
    if (dayDiff !== 0) return dayDiff
    return String(a.time).localeCompare(String(b.time))
  })
}

export default function TimetableTab() {
  const [entries, setEntries] = useState([])
  const [day, setDay] = useState(1)
  const [time, setTime] = useState('09:00')
  const [label, setLabel] = useState('')

  const fetchEntries = () => {
    window.electron?.ipcRenderer.invoke('timetable:list').then((list) => setEntries(list ?? []))
  }

  useEffect(() => {
    fetchEntries()
  }, [])

  const handleAdd = () => {
    if (!time) return
    window.electron?.ipcRenderer
      .invoke('timetable:add', { day, time, label: label.trim() })
      .then(() => {
        setLabel('')
        fetchEntries()
      })
  }

  const handleRemove = (id) => {
    window.electron?.ipcRenderer.invoke('timetable:remove', { id }).then(() => fetchEntries())
  }

  return (
    <>
      <div className="form-group">
        <div className="form-row">
          <select
            className="mac-select"
            value={day}
            onChange={(e) => setDay(Number(e.target.value))}
          >
            {DAY_OPTIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}요일
              </option>
            ))}
          </select>
          <input
            className="mac-input"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
          <input
            className="mac-input"
            style={{ flex: 1, minWidth: 0 }}
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="과목명 (선택)"
          />
          <button className="mac-button" onClick={handleAdd}>
            <BiPlus size={14} />
            추가
          </button>
        </div>
      </div>
      <div className="form-note">
        수업 시간을 등록하면 시작 10분 전에 자동으로 새로고침해 최신 자료를 미리 받아 둡니다.
      </div>

      <div className="form-group">
        {entries.length === 0 ? (
          <div className="form-empty">등록된 시간표가 없습니다</div>
        ) : (
          sortEntries(entries).map((entry) => (
            <div key={entry.id} className="form-row">
              <span style={{ width: 44, flexShrink: 0 }}>{dayLabel(entry.day)}요일</span>
              <span className="form-value" style={{ width: 44, flexShrink: 0 }}>
                {entry.time}
              </span>
              <span className="form-row__text truncate">{entry.label || '이름 없음'}</span>
              <button
                className="mac-button mac-button--icon"
                onClick={() => handleRemove(entry.id)}
                title="삭제"
              >
                <BiTrash size={15} />
              </button>
            </div>
          ))
        )}
      </div>
    </>
  )
}
