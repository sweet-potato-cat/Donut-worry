import { createElement, useEffect, useRef, useState } from 'react'
import { BiLoaderAlt } from 'react-icons/bi'
import Ring from '../Donut/Ring'
import ListPanel from './ListPanel'
import { onIpc } from '../../utils/ipc'

// 과목을 고르는 서브 도넛. kind(강의자료/과제/동영상)에 따라 내용만 달라진다
export default function CourseSubDonut({ kind, courses, openSeq, onCenterClick }) {
  const [selectedCourse, setSelectedCourse] = useState(null)
  const [prevOpenSeq, setPrevOpenSeq] = useState(openSeq)
  const hoveredIndexRef = useRef(null)

  // Sub 도넛을 다시 열 때마다(과목 목록은 그대로 두고) 이전 드릴다운 상태만 초기화
  // (useEffect 대신 렌더 중 조정: openSeq가 바뀐 프레임에 바로 반영되어 깜빡임 없음)
  // 호버 상태는 아래 key={openSeq}로 새로 마운트되는 Ring이 자체적으로 다시 동기화한다
  if (openSeq !== prevOpenSeq) {
    setPrevOpenSeq(openSeq)
    setSelectedCourse(null)
  }

  // 단축키를 놓는 순간 → 마우스가 올라가 있던 과목으로 확정 진입
  // courses는 App에서 미리 불러와 둔 것을 그대로 받으므로(로딩을 기다리는 별도
  // 분기 없이) Main 도넛과 동일하게 곧바로 판정한다. selectedCourse가 이미
  // 세팅된 상태(드릴다운 화면에서 마우스만 조작 중)라면 이 이벤트는 무시한다
  useEffect(() => {
    const handler = () => {
      if (selectedCourse) return
      const index = hoveredIndexRef.current
      if (courses && index !== null && courses[index]) {
        setSelectedCourse(courses[index].name)
      } else {
        window.electron?.ipcRenderer.send('window:hide')
      }
    }
    return onIpc('main:confirm', handler)
  }, [courses, selectedCourse])

  if (selectedCourse) return <ListPanel courseName={selectedCourse} kind={kind} />

  if (!courses || courses.length === 0) {
    return (
      <div className="ring-state">
        <div className="ring-state__card" onClick={onCenterClick}>
          {courses ? (
            <>
              {kind.emptyText}
              <span className="ring-state__hint">누르면 다음 도넛으로 넘어갑니다</span>
            </>
          ) : (
            <BiLoaderAlt size={24} className="spin" />
          )}
        </div>
      </div>
    )
  }

  return (
    <Ring
      key={openSeq}
      tone="blue"
      sectors={courses.map((course) => ({
        label: course.name,
        icon: kind.courseIcon,
        alert: kind.pendingOf(course) > 0
      }))}
      onHoverChange={(index) => {
        hoveredIndexRef.current = index
      }}
      onCenterClick={onCenterClick}
      renderCenter={() => createElement(kind.icon, { size: 42, color: 'var(--khu-blue)' })}
    />
  )
}
