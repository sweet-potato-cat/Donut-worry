/**
 * sync — e-campus 데이터를 API로 가져와 userData에 JSON으로 저장
 * 파일은 내려받지 않는다(강의자료는 목록만 저장하고, 실제 파일은 courses.js가
 * 사용자가 열 때 받는다).
 */

import fs from 'fs'
import { BrowserWindow } from 'electron'
import { ensureAuthenticated, LoginRequiredError, persistSessionCookies } from '../auth.js'
import { DATA_FILES, DATA_ROOT } from '../paths.js'
import {
  fetchAnnouncements,
  fetchAssignments,
  fetchCourses,
  fetchPageHtml,
  fetchSyllabusBody,
  fetchWeeklyModules
} from './api.js'
import { parseGradingWeights, pickBestGradingSnapshot } from './gradingParser.js'
import {
  createAssignmentRecords,
  createGradingRecord,
  createNoticeRecords,
  createWeeklyRecords,
  stripHtml
} from './records.js'

const SYNC_TIMEOUT_MS = 3 * 60 * 1000
const SYLLABUS_LINK_PATTERN = /수업\s*계획서|강의\s*계획서|syllabus|lectPlan/i
const MAX_SYLLABUS_LINKS = 3

// 메인 도넛 4개 메뉴 각각을 개별로 새로고침할 수 있게 카테고리별로 수집 대상을 나눈다.
// 강의자료와 동영상은 같은 주차학습 응답에서 함께 나오므로 한 번에 갱신한다
const CATEGORY_TARGETS = {
  all: ['assignments', 'notices', 'weekly', 'grading'],
  assignments: ['assignments'],
  notices: ['notices'],
  materials: ['weekly'],
  videos: ['weekly']
}

let syncState = {
  running: false,
  category: null,
  lastResult: null,
  lastError: null,
  lastRunAt: null
}

function broadcastSyncEvent(event) {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('course:syncEvent', event)
  }
}

// 과목별 요청을 동시에 보내되, 한 과목이 실패해도 나머지는 살린다
async function collectPerCourse(courses, collect) {
  const settled = await Promise.allSettled(courses.map((course) => collect(course)))

  // 로그인 만료는 과목별 실패가 아니라 동기화 전체의 실패로 다뤄야 한다
  const authFailure = settled.find(
    (result) => result.status === 'rejected' && result.reason instanceof LoginRequiredError
  )
  if (authFailure) throw authFailure.reason

  return settled.map((result, index) => {
    if (result.status === 'fulfilled') return result.value
    console.error(`[sync] ${courses[index].courseId}: ${result.reason?.message}`)
    return null
  })
}

function byDate(key, direction) {
  return (a, b) => {
    const fallback = direction > 0 ? Number.POSITIVE_INFINITY : 0
    const aTime = a[key] ? Date.parse(a[key]) : fallback
    const bTime = b[key] ? Date.parse(b[key]) : fallback
    return (aTime - bTime) * direction
  }
}

async function collectAssignments(courses) {
  const perCourse = await collectPerCourse(courses, async (course) =>
    createAssignmentRecords(course, await fetchAssignments(course)).sort(byDate('dueAt', 1))
  )
  return { assignments: perCourse.flatMap((records) => records ?? []) }
}

async function collectNotices(courses) {
  const perCourse = await collectPerCourse(courses, async (course) =>
    createNoticeRecords(course, await fetchAnnouncements(course)).sort(byDate('postedAt', -1))
  )
  return { notices: perCourse.flatMap((records) => records ?? []) }
}

async function collectWeekly(courses) {
  const perCourse = await collectPerCourse(courses, async (course) =>
    createWeeklyRecords(course, await fetchWeeklyModules(course))
  )
  return {
    videos: perCourse.flatMap((records) => records?.videos ?? []),
    materials: perCourse.flatMap((records) => records?.materials ?? [])
  }
}

function extractSyllabusLinks(syllabusBody) {
  const links = []
  for (const [, href, label] of syllabusBody.matchAll(
    /<a\b[^>]*\shref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
  )) {
    const url = href.replace(/&amp;/g, '&')
    if (SYLLABUS_LINK_PATTERN.test(stripHtml(label)) || SYLLABUS_LINK_PATTERN.test(url)) {
      links.push(url)
    }
  }
  return [...new Set(links)].slice(0, MAX_SYLLABUS_LINKS)
}

async function collectCourseGrading(course) {
  const syllabusBody = await fetchSyllabusBody(course)
  const snapshots = [{ sourceUrl: course.courseUrl, text: stripHtml(syllabusBody) }]

  for (const url of extractSyllabusLinks(syllabusBody)) {
    try {
      snapshots.push({ sourceUrl: url, text: stripHtml(await fetchPageHtml(url)) })
    } catch (err) {
      console.error(`[sync] syllabus ${course.courseId}: ${err.message}`)
    }
  }

  const snapshot = pickBestGradingSnapshot(snapshots) ?? null
  return createGradingRecord(course, {
    snapshot,
    weights: snapshot ? parseGradingWeights(snapshot.text) : []
  })
}

async function collectGrading(courses) {
  const perCourse = await collectPerCourse(courses, collectCourseGrading)
  return {
    grading: perCourse.map(
      (record, index) =>
        record ?? createGradingRecord(courses[index], { error: '수업계획서를 읽지 못했습니다' })
    )
  }
}

const COLLECTORS = {
  assignments: collectAssignments,
  notices: collectNotices,
  weekly: collectWeekly,
  grading: collectGrading
}

function readFileText(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8')
  } catch {
    return null
  }
}

// 결과를 저장하고, 이전 내용과 달라진 게 있었는지 돌려준다.
// isOverdue처럼 시간이 지나면 저절로 바뀌는 값은 "변경"으로 치지 않는다
function writeResults(results) {
  const stable = (text) => (text ?? '').replace(/"isOverdue": (true|false),?/g, '')
  let changed = false

  fs.mkdirSync(DATA_ROOT, { recursive: true })

  for (const [key, records] of Object.entries(results)) {
    const filePath = DATA_FILES[key]
    const next = JSON.stringify(records, null, 2)
    if (stable(readFileText(filePath)) !== stable(next)) changed = true
    fs.writeFileSync(filePath, next)
  }

  return changed
}

async function runSync(category, interactive) {
  await ensureAuthenticated({ interactive })

  const courses = await fetchCourses()
  const targets = CATEGORY_TARGETS[category] ?? CATEGORY_TARGETS.all
  const collected = await Promise.all(targets.map((target) => COLLECTORS[target](courses)))
  const changed = writeResults(Object.assign({}, ...collected))

  await persistSessionCookies()
  return changed
}

function withTimeout(promise, timeoutMs, message) {
  let timer = null
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), timeoutMs)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

export function getSyncState() {
  return { ...syncState }
}

// interactive: 로그인이 필요할 때 로그인 창을 띄워도 되는지.
// 사용자가 직접 누른 새로고침은 true, 시간표에 따른 자동 새로고침은 false
export function startSync(category = 'all', { interactive = true } = {}) {
  if (syncState.running) return { ...syncState }

  const lastRunAt = Date.now()
  syncState = { running: true, category, lastResult: null, lastError: null, lastRunAt }
  broadcastSyncEvent({ type: 'start', category })

  // 로그인 창이 떠 있는 동안은 사용자가 입력 중이므로 제한 시간을 넉넉히 둔다
  const timeoutMs = interactive ? SYNC_TIMEOUT_MS + 5 * 60 * 1000 : SYNC_TIMEOUT_MS

  withTimeout(
    runSync(category, interactive),
    timeoutMs,
    '새로고침 시간이 너무 오래 걸려 중단했습니다'
  )
    .then((changed) => {
      syncState = { running: false, category, lastResult: 'success', lastError: null, lastRunAt }
      broadcastSyncEvent({
        type: 'done',
        category,
        success: true,
        changed,
        message: changed ? '새로고침 완료' : '새로 가져올 내용이 없습니다',
        error: null
      })
    })
    .catch((err) => {
      const error =
        err instanceof LoginRequiredError
          ? `로그인이 필요합니다${err.message && err.message !== '로그인이 필요합니다' ? ` (${err.message})` : ''}`
          : (err.message ?? '새로고침에 실패했습니다')
      console.error(`[sync] ${category} failed: ${error}`)
      syncState = { running: false, category, lastResult: 'error', lastError: error, lastRunAt }
      broadcastSyncEvent({ type: 'done', category, success: false, changed: false, error })
    })

  return { ...syncState }
}
