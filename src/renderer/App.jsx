import { useState, useEffect, useRef } from 'react'
import Donut from './components/Donut/Donut'
import CoursePage from './components/pages/CoursePage'
import NoticePage from './components/pages/NoticePage'
import CourseSubDonut from './components/SubDonut/CourseSubDonut'
import { LECTURE, ASSIGNMENT, VIDEO } from './components/kinds'
import './assets/main.css'
import { onIpc } from './utils/ipc'

// 메인 도넛 섹터 순서(강의자료, 과제, 동영상, 공지)와 같은 순서
const KINDS = [LECTURE, ASSIGNMENT, VIDEO]

export default function App() {
  const [activeSubDonut, setActiveSubDonut] = useState(null) // null | 0(강의자료) | 1(과제) | 2(동영상)
  const [page, setPage] = useState(null) // null | 0~3 (단축키를 떼는 순간 확정된 페이지)
  const [donutShowSeq, setDonutShowSeq] = useState(0) // 도넛을 띄울 때마다 증가 — 커서 위치 기준 초기 호버를 다시 계산시키는 신호
  const [donutCursor, setDonutCursor] = useState(null) // 도넛이 다시 보일 때의 창 기준 커서 좌표
  const [subDonutOpenSeq, setSubDonutOpenSeq] = useState(0) // Sub 도넛을 열 때마다 증가 — 과목 목록은 유지한 채 이전 드릴다운/호버 상태만 초기화하는 신호
  const hoveredIndexRef = useRef(null)

  // Sub 도넛의 과목 목록을 앱이 뜨자마자 미리 불러온다(각 SubDonut이 열릴 때마다
  // 자체적으로 fetch하며 로딩을 기다리던 예전 방식은, Main 도넛과 달리 로딩 중에
  // 단축키를 떼면 아직 반영되지 않은 호버 상태로 판정되어 창이 그냥 닫혀버리는
  // 문제가 있었다. 미리 불러와 두면 사용자가 실제로 단축키를 누를 때는 이미
  // 데이터가 준비되어 있어 Main 도넛과 동일하게 즉시 판정할 수 있다)
  const [lectureCourses, setLectureCourses] = useState(null)
  const [assignmentCourses, setAssignmentCourses] = useState(null)
  const [videoCourses, setVideoCourses] = useState(null)

  const fetchLectureCourses = () =>
    window.electron?.ipcRenderer.invoke('course:list').then((list) => setLectureCourses(list ?? []))
  const fetchAssignmentCourses = () =>
    window.electron?.ipcRenderer
      .invoke('assignment:listCourses')
      .then((list) => setAssignmentCourses(list ?? []))
  const fetchVideoCourses = () =>
    window.electron?.ipcRenderer
      .invoke('video:listCourses')
      .then((list) => setVideoCourses(list ?? []))

  useEffect(() => {
    fetchLectureCourses()
    fetchAssignmentCourses()
    fetchVideoCourses()
  }, [])

  // 새로고침(개별/전체)이 끝나면 Sub 도넛에 미리 불러와 둔 과목 목록도 다시
  // 가져온다. 안 그러면 메인 도넛 페이지에서 새로고침해 최신 데이터를 받아도
  // 앱이 켜질 때 캐시해 둔 예전(또는 빈) 목록이 Sub 도넛에 계속 남아 있게 된다
  useEffect(() => {
    const handler = (_e, event) => {
      if (event.type !== 'done' || !event.success) return
      if (event.category === 'all' || event.category === 'materials') fetchLectureCourses()
      if (event.category === 'all' || event.category === 'assignments') fetchAssignmentCourses()
      if (event.category === 'all' || event.category === 'videos') fetchVideoCourses()
    }
    return onIpc('course:syncEvent', handler)
  }, [])

  const handleHoverChange = (index) => {
    hoveredIndexRef.current = index
  }

  // Main 도넛이 다시 열릴 때 상태 초기화
  useEffect(() => {
    const handler = (_e, cursor) => {
      setActiveSubDonut(null)
      setPage(null)
      hoveredIndexRef.current = null
      setDonutCursor(cursor ?? null)
      setDonutShowSeq((n) => n + 1)
    }
    return onIpc('main:show', handler)
  }, [])

  // 도넛 가운데를 누를 때마다 메인 → 강의자료 → 과제 → 동영상 → 메인 순으로 전환
  // (매번 새로 마운트시켜 이전 드릴다운/호버 상태가 남지 않도록 openSeq를 올린다)
  const cycleDonut = () => {
    hoveredIndexRef.current = null
    setDonutCursor(null) // 커서는 지금 가운데에 있으므로, 창을 띄울 때의 좌표로 호버를 잡지 않게 한다
    setActiveSubDonut((current) =>
      current === null ? 0 : current + 1 < KINDS.length ? current + 1 : null
    )
    setSubDonutOpenSeq((n) => n + 1)
    setDonutShowSeq((n) => n + 1)
  }

  // Option+Space를 떼는 순간 → 마우스가 올라가 있던 섹터로 확정 이동
  useEffect(() => {
    // 서브 도넛이 떠 있을 땐 CourseSubDonut이 같은 이벤트로 과목을 확정한다
    if (activeSubDonut !== null) return
    const handler = () => {
      const index = hoveredIndexRef.current
      if (index !== null) {
        setPage(index)
        window.electron?.ipcRenderer.send('window:show-page')
      } else {
        window.electron?.ipcRenderer.send('window:hide')
      }
    }
    return onIpc('main:confirm', handler)
  }, [activeSubDonut])

  // Esc → 창을 닫고, 다시 열 때는 Option+Space로 새로 호출
  useEffect(() => {
    const handler = (e) => {
      if (e.key !== 'Escape') return
      if (page !== null || activeSubDonut !== null) {
        setPage(null)
        setActiveSubDonut(null)
        window.electron?.ipcRenderer.send('window:hide')
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [page, activeSubDonut])

  const activeKind = activeSubDonut !== null ? KINDS[activeSubDonut] : null
  const activeSubDonutCourses =
    activeSubDonut !== null
      ? [lectureCourses, assignmentCourses, videoCourses][activeSubDonut]
      : null

  // 창 전체가 드래그 영역이고, 클릭을 받아야 하는 부분만 no-drag로 뺀다
  // (페이지는 머리말이 드래그 손잡이 역할을 한다)
  return (
    <div className="app">
      {page !== null ? (
        page < KINDS.length ? (
          <CoursePage key={page} kind={KINDS[page]} />
        ) : (
          <NoticePage />
        )
      ) : activeKind ? (
        <div className="no-drag">
          <CourseSubDonut
            kind={activeKind}
            courses={activeSubDonutCourses}
            openSeq={subDonutOpenSeq}
            onCenterClick={cycleDonut}
          />
        </div>
      ) : (
        <div className="no-drag">
          <Donut
            key={donutShowSeq}
            onHoverChange={handleHoverChange}
            initialCursor={donutCursor}
            onCenterClick={cycleDonut}
          />
        </div>
      )}
    </div>
  )
}
