import {
  BiSolidBookAlt,
  BiSolidPencil,
  BiSolidVideo,
  BiSolidFolder,
  BiTask,
  BiSolidMoviePlay
} from 'react-icons/bi'
import FileRow from './rows/FileRow'
import AssignmentRow from './rows/AssignmentRow'
import VideoRow from './rows/VideoRow'

// 과목 단위로 묶이는 세 메뉴(강의자료·과제·동영상)의 차이점만 모아 둔 설정.
// 페이지(pages/CoursePage)와 서브 도넛(SubDonut/CourseSubDonut)이 함께 쓴다
export const LECTURE = {
  title: '강의자료',
  icon: BiSolidBookAlt,
  courseIcon: BiSolidFolder, // 과목 폴더
  category: 'materials',
  listChannel: 'course:list',
  itemsChannel: 'course:listFiles',
  Row: FileRow,
  keyOf: (item) => item.id,
  pendingOf: () => 0,
  pendingLabel: null,
  emptyText: '강의자료가 없습니다',
  itemEmptyText: '자료가 없습니다'
}

export const ASSIGNMENT = {
  title: '과제',
  icon: BiSolidPencil,
  courseIcon: BiTask, // 과목별 과제 목록
  category: 'assignments',
  listChannel: 'assignment:listCourses',
  itemsChannel: 'assignment:listByCourse',
  Row: AssignmentRow,
  keyOf: (item) => item.assignmentId,
  pendingOf: (course) => course.pending ?? 0,
  pendingLabel: '미제출',
  emptyText: '과제 정보가 없습니다',
  itemEmptyText: '과제가 없습니다'
}

export const VIDEO = {
  title: '동영상',
  icon: BiSolidVideo,
  courseIcon: BiSolidMoviePlay, // 과목별 강의 영상
  category: 'videos',
  listChannel: 'video:listCourses',
  itemsChannel: 'video:listByCourse',
  Row: VideoRow,
  keyOf: (item, index) => `${item.url}-${index}`,
  pendingOf: (course) => course.incomplete ?? 0,
  pendingLabel: '미완료',
  emptyText: '동영상 정보가 없습니다',
  itemEmptyText: '동영상이 없습니다'
}
