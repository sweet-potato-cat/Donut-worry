import * as auth from './auth.js'
import * as courses from './courses.js'
import * as sync from './sync/index.js'
import * as assignments from './assignments.js'
import * as videos from './videos.js'
import * as notices from './notices.js'
import * as settings from './settings.js'
import * as grading from './grading.js'
import * as credentials from './credentials.js'

/**
 * core.js — Fan-in 중앙 라우터
 * 모든 기능은 이 파일을 통해서만 호출됨
 *
 * 기능 추가 시: 아래 handlers에 항목만 추가
 */

const handlers = {
  // ── 강의자료(목록은 동기화 결과, 파일은 열 때 내려받음) ──────
  'course:list': async () => {
    return courses.listCourses()
  },

  'course:listFiles': async ({ courseName }) => {
    return courses.listCourseFiles(courseName)
  },

  'course:openFile': async ({ id }) => {
    await courses.openCourseFile(id)
    return { success: true }
  },

  'course:sync': async ({ category } = {}) => {
    return sync.startSync(category)
  },

  'course:syncStatus': async () => {
    return sync.getSyncState()
  },

  // ── 과제 ──────────────────────────────────────────────
  'assignment:listCourses': async () => {
    return assignments.listAssignmentCourses()
  },

  'assignment:listByCourse': async ({ courseName }) => {
    return assignments.listAssignmentsForCourse(courseName)
  },

  'assignment:open': async ({ url }) => {
    await assignments.openAssignment(url)
    return { success: true }
  },

  // ── 동영상 ────────────────────────────────────────────
  'video:listCourses': async () => {
    return videos.listVideoCourses()
  },

  'video:listByCourse': async ({ courseName }) => {
    return videos.listVideosForCourse(courseName)
  },

  'video:open': async ({ url }) => {
    await videos.openVideo(url)
    return { success: true }
  },

  // ── 공지 ──────────────────────────────────────────────
  'notice:list': async () => {
    return notices.listNotices()
  },

  'notice:open': async ({ url }) => {
    await notices.openNotice(url)
    return { success: true }
  },

  // ── 환경설정(단축키/시간표) ────────────────────────────
  'settings:get': async () => {
    return settings.getSettings()
  },

  'settings:setMainHotkey': async ({ keys }) => {
    return settings.setMainHotkey(keys)
  },

  'settings:resetMainHotkey': async () => {
    return settings.resetMainHotkey()
  },

  'settings:getLoginItem': async () => {
    return settings.getLoginItemStatus()
  },

  'settings:setLoginItem': async ({ enabled }) => {
    return settings.setLoginItemStatus(enabled)
  },

  'timetable:list': async () => {
    return settings.listTimetable()
  },

  'timetable:add': async ({ day, time, label }) => {
    return settings.addTimetableEntry({ day, time, label })
  },

  'timetable:remove': async ({ id }) => {
    return settings.removeTimetableEntry(id)
  },

  // ── 성적 계산기 ────────────────────────────────────────
  'grading:listCourses': async () => {
    return grading.listGradingCourses()
  },

  // ── e-campus 로그인 세션 ────────────────────────────────
  'auth:status': async () => {
    return auth.getAuthStatus()
  },

  'auth:login': async () => {
    await auth.openLoginWindow()
    return auth.getAuthStatus()
  },

  'auth:logout': async () => {
    return auth.logout()
  },

  // ── e-campus 자동로그인 계정 ─────────────────────────────
  'credentials:get': async () => {
    return credentials.getCredentialsStatus()
  },

  'credentials:save': async ({ id, password }) => {
    return credentials.saveCredentials({ id, password })
  },

  'credentials:clear': async () => {
    return credentials.clearCredentials()
  }
}

/**
 * IPC에서 호출하는 단일 진입점
 * @param {string} channel - 핸들러 키 (예: 'lecture:sync')
 * @param {object} payload - 전달 데이터
 */
export async function handle(channel, payload = {}) {
  const handler = handlers[channel]
  if (!handler) {
    throw new Error(`[core] 알 수 없는 채널: ${channel}`)
  }
  try {
    return await handler(payload)
  } catch (err) {
    console.error(`[core] ${channel} 처리 중 오류:`, err)
    throw err
  }
}
