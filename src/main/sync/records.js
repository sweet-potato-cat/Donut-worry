/**
 * records.js — API 응답을 앱이 저장·표시하는 레코드 형태로 바꾸는 순수 함수 모음
 */

import { ORIGIN } from '../auth.js'
import { calculateTotalPercent } from './gradingParser.js'

const SUBMITTED_STATES = new Set(['submitted', 'graded', 'pending_review'])
const NON_SUBMIT_TYPES = new Set(['none', 'not_graded'])
const VIDEO_TYPES = new Set(['movie', 'video', 'vod', 'mp4', 'everlec', 'screenlecture'])
const DOCUMENT_TYPES = new Set([
  'pdf',
  'ppt',
  'pptx',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'hwp',
  'hwpx',
  'zip'
])

export function stripHtml(value) {
  return String(value ?? '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

export function sanitizeFileName(value) {
  return String(value ?? '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
}

function courseFields(course) {
  return {
    courseId: course.courseId,
    courseName: course.courseName,
    courseCode: course.courseCode ?? ''
  }
}

// ── 과제 ────────────────────────────────────────────────

function isSubmissionMissing(submission) {
  if (submission.excused) return false
  const workflowState = String(submission.workflow_state ?? '').toLowerCase()
  return !(submission.submitted_at || SUBMITTED_STATES.has(workflowState))
}

function createAssignmentRecord(course, assignment) {
  const submission = assignment.submission ?? {}
  const dueAt = assignment.due_at ?? null
  const dueTime = dueAt ? Date.parse(dueAt) : NaN

  return {
    ...courseFields(course),
    assignmentId: String(assignment.id ?? ''),
    title: assignment.name ?? '',
    descriptionText: stripHtml(assignment.description),
    htmlUrl: assignment.html_url ?? '',
    dueAt,
    unlockAt: assignment.unlock_at ?? null,
    lockAt: assignment.lock_at ?? null,
    pointsPossible: assignment.points_possible ?? null,
    submissionTypes: assignment.submission_types ?? [],
    published: assignment.published ?? true,
    submissionStatus: submission.workflow_state ?? '',
    submittedAt: submission.submitted_at ?? null,
    score: submission.score ?? null,
    missing: Boolean(submission.missing),
    late: Boolean(submission.late),
    excused: Boolean(submission.excused),
    isOverdue: Number.isFinite(dueTime) ? dueTime < Date.now() : false,
    isUnsubmitted: isSubmissionMissing(submission)
  }
}

function isActualAssignment(record) {
  if (!record.assignmentId || !record.title || record.published === false || record.excused) {
    return false
  }
  return record.submissionTypes.some((type) => !NON_SUBMIT_TYPES.has(String(type).toLowerCase()))
}

export function createAssignmentRecords(course, assignments) {
  return assignments
    .map((assignment) => createAssignmentRecord(course, assignment))
    .filter(isActualAssignment)
}

// ── 공지 ────────────────────────────────────────────────

export function createNoticeRecords(course, announcements) {
  return announcements
    .map((announcement) => ({
      ...courseFields(course),
      noticeId: String(announcement.id ?? ''),
      title: announcement.title ?? '',
      messageText: stripHtml(announcement.message),
      htmlUrl: announcement.html_url ?? '',
      postedAt: announcement.posted_at ?? announcement.created_at ?? null,
      authorName: announcement.author?.display_name ?? announcement.user_name ?? '',
      isRead: announcement.read_state === 'read',
      isPinned: Boolean(announcement.pinned)
    }))
    .filter((notice) => notice.noticeId && notice.title)
}

// ── 주차학습(동영상 / 강의자료) ───────────────────────────

function positionText(value) {
  return value === null || value === undefined ? '' : String(value)
}

function fileExtension(fileName) {
  const match = String(fileName ?? '').match(/\.([A-Za-z0-9]{1,8})$/)
  return match ? match[1].toLowerCase() : ''
}

// 이전 버전이 내려받아 둔 파일과 같은 이름이 되도록 규칙을 유지한다:
// "[과목명(분반 제외)] 제목.확장자"
function createMaterialFileName(course, title, extension) {
  const courseLabel = sanitizeFileName(course.courseName)
    .replace(/\s+[A-Z]?\d+\s*분반$/i, '')
    .trim()
  const prefix = `[${courseLabel}]`
  const baseTitle = sanitizeFileName(title).replace(/\.[A-Za-z0-9]{1,8}$/, '')
  const name = baseTitle.startsWith(prefix) ? baseTitle : `${prefix} ${baseTitle}`

  return extension ? `${name}.${extension}` : name
}

export function createWeeklyRecords(course, modules) {
  const videos = []
  const materials = []
  const usedFileNames = new Set()

  for (const module of modules) {
    for (const item of module.module_items ?? []) {
      const data = item.content_data ?? {}
      const content = data.item_content_data
      if (item.content_type !== 'attendance_item' || !content) continue

      const type = String(content.content_type ?? '').toLowerCase()
      const base = {
        ...courseFields(course),
        id: String(item.module_item_id),
        title: item.title ?? content.title ?? '',
        type,
        week: positionText(data.week_position ?? module.week_position),
        lesson: positionText(data.lesson_position),
        unlockAt: data.unlock_at ?? null,
        dueAt: data.due_at ?? null,
        url: `${ORIGIN}/courses/${course.courseId}/modules/items/${item.module_item_id}`
      }

      if (VIDEO_TYPES.has(type)) {
        const isCompleted = item.completed === true || item.attendance_status === 'attendance'
        videos.push({
          ...base,
          durationSec: content.duration ?? null,
          progressPercent: isCompleted ? 100 : 0,
          isCompleted
        })
        continue
      }

      // 아직 공개되지 않은 자료는 받을 수 없으므로 목록에서 제외한다
      if (data.opened === false) continue

      const extension = fileExtension(content.file_name) || (DOCUMENT_TYPES.has(type) ? type : '')
      if (!extension || !content.content_id) continue

      // 같은 과목에 제목이 같은 자료가 둘 이상이면 서로 덮어쓰지 않게 구분한다
      let fileName = createMaterialFileName(course, base.title, extension)
      if (usedFileNames.has(fileName)) {
        fileName = createMaterialFileName(course, `${base.title} (${base.id})`, extension)
      }
      usedFileNames.add(fileName)

      materials.push({ ...base, contentId: content.content_id, fileName })
    }
  }

  return { videos, materials }
}

// ── 성적 반영 비율 ───────────────────────────────────────

export function createGradingRecord(course, { snapshot = null, weights = [], error = '' } = {}) {
  const totalPercent = calculateTotalPercent(weights)
  const status =
    weights.length > 0 && totalPercent >= 95 && totalPercent <= 105
      ? 'parsed'
      : snapshot
        ? 'needs-review'
        : error
          ? 'error'
          : 'not-found'

  return {
    ...courseFields(course),
    status,
    sourceUrl: snapshot?.sourceUrl ?? '',
    weights,
    totalPercent,
    error
  }
}
