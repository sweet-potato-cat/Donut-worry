import { BiPlayCircle, BiCheckCircle } from 'react-icons/bi'

export default function VideoRow({ item }) {
  const open = () => window.electron?.ipcRenderer.invoke('video:open', { url: item.url })
  // 주차·차시는 숫자만 내려오는 경우가 많아 단위를 붙여 보여준다
  const withUnit = (value, unit) => (/^\d+$/.test(String(value ?? '')) ? `${value}${unit}` : value)
  const where = [withUnit(item.week, '주차'), withUnit(item.lesson, '차시')]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="row" onClick={open} title={item.title}>
      {item.isCompleted ? (
        <BiCheckCircle size={18} className="row__icon" />
      ) : (
        <BiPlayCircle size={18} className="row__icon" style={{ color: 'var(--accent)' }} />
      )}
      <div className="row__main">
        <div className={`row__title truncate ${item.isCompleted ? 'row__title--dim' : ''}`}>
          {item.title}
        </div>
        {where && <div className="row__meta">{where}</div>}
      </div>
      {item.isCompleted ? (
        <span className="pill pill--ok">완료</span>
      ) : (
        <span className="pill pill--danger">{item.progressPercent ?? 0}%</span>
      )}
    </div>
  )
}
