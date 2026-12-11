import { createElement, useEffect, useState } from 'react'
import { BiLoaderAlt } from 'react-icons/bi'
import { useCourseItems } from '../../hooks/useCourseItems'
import PageShell from './PageShell'
import Group from './Group'

function CourseItems({ kind, courseName }) {
  const { items, loading, setItems } = useCourseItems(kind.itemsChannel, courseName)

  if (loading) return <div className="empty empty--inline">불러오는 중…</div>
  if (items.length === 0) return <div className="empty empty--inline">{kind.itemEmptyText}</div>

  return items.map((item, index) =>
    createElement(kind.Row, {
      key: kind.keyOf(item, index),
      item,
      onChange: (next) => setItems((prev) => prev.map((it, i) => (i === index ? next : it)))
    })
  )
}

// 과목별로 묶어 보여주는 페이지(강의자료·과제·동영상 공용)
export default function CoursePage({ kind }) {
  const [courses, setCourses] = useState(null)
  const [expanded, setExpanded] = useState(() => new Set())
  // 새로고침이 끝나면 펼쳐둔 과목의 항목도 다시 불러오도록 key를 바꾼다
  const [refreshSeq, setRefreshSeq] = useState(0)

  const fetchCourses = () =>
    window.electron?.ipcRenderer
      .invoke(kind.listChannel)
      .then((list) => setCourses(list ?? []))
      .catch(() => setCourses([]))

  useEffect(() => {
    fetchCourses()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind])

  const toggle = (name) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (!next.delete(name)) next.add(name)
      return next
    })

  const pendingTotal = (courses ?? []).reduce((sum, course) => sum + kind.pendingOf(course), 0)
  const summary = !courses
    ? null
    : kind.pendingLabel
      ? pendingTotal > 0
        ? `${kind.pendingLabel} ${pendingTotal}건`
        : `${kind.pendingLabel} 없음`
      : `${courses.length}과목`

  return (
    <PageShell
      title={kind.title}
      summary={summary}
      category={kind.category}
      onRefreshed={() => {
        fetchCourses()
        setRefreshSeq((n) => n + 1)
      }}
    >
      {!courses ? (
        <div className="empty">
          <BiLoaderAlt size={22} className="spin" />
        </div>
      ) : courses.length === 0 ? (
        <div className="empty">{kind.emptyText}</div>
      ) : (
        courses.map((course) => {
          const pending = kind.pendingOf(course)
          return (
            <Group
              key={course.name}
              name={course.name}
              open={expanded.has(course.name)}
              onToggle={() => toggle(course.name)}
              badge={
                pending > 0 ? (
                  <span className="pill pill--danger">
                    {kind.pendingLabel} {pending}
                  </span>
                ) : null
              }
            >
              <CourseItems key={refreshSeq} kind={kind} courseName={course.name} />
            </Group>
          )
        })
      )}
    </PageShell>
  )
}
