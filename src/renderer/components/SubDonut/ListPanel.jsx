import { createElement } from 'react'
import { BiLoaderAlt } from 'react-icons/bi'
import { useCourseItems } from '../../hooks/useCourseItems'

// 서브 도넛에서 과목을 고른 뒤 뜨는 400×400 목록 패널
export default function ListPanel({ courseName, kind }) {
  const { items, loading, setItems } = useCourseItems(kind.itemsChannel, courseName)

  const replaceItem = (index, next) =>
    setItems((prev) => prev.map((item, i) => (i === index ? next : item)))

  return (
    <div className="panel">
      <div className="panel__header">
        {createElement(kind.icon, { size: 18, style: { flexShrink: 0 } })}
        <span className="truncate">{courseName}</span>
      </div>
      <div className="panel__body">
        {loading ? (
          <div className="empty">
            <BiLoaderAlt size={22} className="spin" />
          </div>
        ) : items.length === 0 ? (
          <div className="empty">{kind.itemEmptyText}</div>
        ) : (
          items.map((item, index) =>
            createElement(kind.Row, {
              key: kind.keyOf(item, index),
              item,
              onChange: (next) => replaceItem(index, next)
            })
          )
        )}
      </div>
    </div>
  )
}
