/**
 * api.js — Canvas REST API / LearningX(주차학습) API / 콘텐츠 서버 호출
 * 모두 로그인 세션(auth.js)의 fetch로 나간다.
 */

import fs from 'fs'
import path from 'path'
import { Readable } from 'stream'
import { pipeline } from 'stream/promises'
import { getLearningXToken, getSession, LoginRequiredError, ORIGIN } from '../auth.js'

const COMMONS_ORIGIN = 'https://commons.khu.ac.kr'

async function parseJson(response) {
  // Canvas는 쿠키 인증 응답 앞에 JSON 하이재킹 방지용 while(1);을 붙인다
  return JSON.parse((await response.text()).replace(/^while\(1\);/, ''))
}

async function canvasGetAll(firstPath) {
  const results = []
  let nextUrl = `${ORIGIN}${firstPath}`

  while (nextUrl) {
    const response = await getSession().fetch(nextUrl, { headers: { Accept: 'application/json' } })

    if (response.status === 401) throw new LoginRequiredError()
    // 과목에 따라 특정 기능이 꺼져 있으면 403/404가 온다. 그 과목만 건너뛴다
    if (!response.ok) break

    results.push(...(await parseJson(response)))

    const nextMatch = (response.headers.get('link') ?? '').match(/<([^>]+)>;\s*rel="next"/)
    nextUrl = nextMatch?.[1] ?? null
  }

  return results
}

export async function fetchCourses() {
  const courses = await canvasGetAll(
    '/api/v1/courses?enrollment_state=active&include[]=term&per_page=100'
  )

  return courses
    .filter((course) => course.id && course.name)
    .map((course) => ({
      courseId: String(course.id),
      courseName: course.name,
      courseCode: course.course_code ?? '',
      termName: course.term?.name ?? '',
      courseUrl: `${ORIGIN}/courses/${course.id}`
    }))
}

export function fetchAssignments(course) {
  return canvasGetAll(
    `/api/v1/courses/${course.courseId}/assignments?include[]=submission&per_page=100`
  )
}

export async function fetchAnnouncements(course) {
  const [globalAnnouncements, courseAnnouncements] = await Promise.all([
    canvasGetAll(`/api/v1/announcements?context_codes[]=course_${course.courseId}&per_page=100`),
    canvasGetAll(
      `/api/v1/courses/${course.courseId}/discussion_topics?only_announcements=true&per_page=100`
    )
  ])

  const seen = new Set()
  return [...globalAnnouncements, ...courseAnnouncements].filter((announcement) => {
    const key = String(announcement.id ?? announcement.html_url ?? announcement.title ?? '')
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export async function fetchSyllabusBody(course) {
  const response = await getSession().fetch(
    `${ORIGIN}/api/v1/courses/${course.courseId}?include[]=syllabus_body`,
    { headers: { Accept: 'application/json' } }
  )
  if (!response.ok) return ''
  return (await parseJson(response)).syllabus_body ?? ''
}

// 수업계획서 원문(수강신청 사이트 등 외부 페이지)을 텍스트로 읽어온다
export async function fetchPageHtml(url) {
  const response = await getSession().fetch(url)
  if (!response.ok) return ''
  return response.text()
}

// 과목의 주차학습 전체(주차 → 항목)를 한 번에 가져온다
export async function fetchWeeklyModules(course) {
  const request = async (token) =>
    getSession().fetch(
      `${ORIGIN}/learningx/api/v1/courses/${course.courseId}/modules?include_detail=true`,
      { headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } }
    )

  let response = await request(await getLearningXToken(course.courseId))

  // 토큰이 서버 쪽에서 먼저 무효화된 경우 한 번만 새로 받아 재시도
  if (response.status === 401) {
    response = await request(await getLearningXToken(course.courseId, { forceRefresh: true }))
  }

  if (!response.ok) return []
  const modules = await parseJson(response)
  return Array.isArray(modules) ? modules : []
}

function decodeXmlText(value) {
  return value
    .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim()
}

// 콘텐츠 서버가 알려주는 원본 파일 다운로드 주소. 내려받을 수 없는 콘텐츠면 null
export async function resolveDownloadUrl(contentId) {
  const response = await getSession().fetch(
    `${COMMONS_ORIGIN}/viewer/ssplayer/uniplayer_support/content.php?content_id=${encodeURIComponent(contentId)}`
  )
  if (!response.ok) return null

  const xml = await response.text()
  const raw = xml.match(/<content_download_uri>([\s\S]*?)<\/content_download_uri>/)?.[1]
  const uri = raw ? decodeXmlText(raw) : ''
  if (!uri) return null

  return new URL(uri, COMMONS_ORIGIN).href
}

export async function downloadFile(url, destination) {
  const response = await getSession().fetch(url)
  if (!response.ok || !response.body) {
    throw new Error(`파일을 내려받지 못했습니다 (${response.status})`)
  }

  await fs.promises.mkdir(path.dirname(destination), { recursive: true })

  // 받다가 끊긴 파일이 완성본처럼 남지 않도록 임시 파일에 받은 뒤 이름을 바꾼다
  const temporary = `${destination}.part`
  try {
    await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(temporary))
    await fs.promises.rename(temporary, destination)
  } catch (err) {
    await fs.promises.rm(temporary, { force: true })
    throw err
  }
}
