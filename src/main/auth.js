/**
 * auth.js — 경희대 e-campus(Canvas) 로그인 세션 전담
 *
 * 별도 브라우저를 띄우지 않고 Electron의 영구 세션(partition) 하나에 로그인 쿠키를
 * 보관한다. 모든 API 호출은 이 세션의 fetch로 나가므로 쿠키가 자동으로 실린다.
 */

import { join } from 'path'
import { app, BrowserWindow, session } from 'electron'
import { getDecryptedCredentials } from './credentials.js'

export const ORIGIN = 'https://khcanvas.khu.ac.kr'

const PARTITION = 'persist:khcanvas'
const WEEKLY_LEARNING_TOOL_ID = '196'
const SESSION_COOKIE_LIFETIME_SEC = 30 * 24 * 60 * 60
const AUTO_LOGIN_TIMEOUT_MS = 20_000
const ALERT_LOG_PREFIX = '[khu-alert] '

export class LoginRequiredError extends Error {
  constructor(message = '로그인이 필요합니다') {
    super(message)
    this.name = 'LoginRequiredError'
  }
}

export function getSession() {
  return session.fromPartition(PARTITION)
}

export async function isAuthenticated() {
  try {
    const response = await getSession().fetch(`${ORIGIN}/api/v1/users/self`, {
      headers: { Accept: 'application/json' }
    })
    return response.ok
  } catch {
    return false
  }
}

// Canvas/LearningX의 로그인 쿠키는 만료일이 없는 "세션 쿠키"라, 그대로 두면 앱을
// 종료하는 순간 사라져 매번 다시 로그인해야 한다. 만료일을 붙여 다시 저장해
// 디스크에 남게 한다(서버 쪽 세션이 살아있는 동안은 재로그인 없이 이어진다)
export async function persistSessionCookies() {
  const ses = getSession()
  const expirationDate = Math.floor(Date.now() / 1000) + SESSION_COOKIE_LIFETIME_SEC

  for (const cookie of await ses.cookies.get({})) {
    const host = (cookie.domain ?? '').replace(/^\./, '')
    if (!cookie.session || !host.endsWith('khu.ac.kr')) continue

    try {
      await ses.cookies.set({
        url: `https://${host}${cookie.path ?? '/'}`,
        name: cookie.name,
        value: cookie.value,
        domain: cookie.hostOnly ? undefined : cookie.domain,
        path: cookie.path,
        secure: cookie.secure,
        httpOnly: cookie.httpOnly,
        sameSite: cookie.sameSite,
        expirationDate
      })
    } catch (err) {
      console.error(`[auth] failed to persist cookie ${cookie.name}: ${err.message}`)
    }
  }

  await ses.cookies.flushStore()
}

function isLoggedInUrl(rawUrl) {
  try {
    const url = new URL(rawUrl)
    return url.origin === ORIGIN && !url.pathname.includes('/login')
  } catch {
    return false
  }
}

function waitFor(predicate, timeoutMs, intervalMs = 300) {
  return new Promise((resolve) => {
    const startedAt = Date.now()
    const tick = async () => {
      let result = false
      try {
        result = await predicate()
      } catch {
        result = false
      }
      if (result) return resolve(true)
      if (Date.now() - startedAt >= timeoutMs) return resolve(false)
      setTimeout(tick, intervalMs)
    }
    tick()
  })
}

// 저장된 계정으로 화면에 보이지 않는 창에서 로그인 폼을 제출한다.
// 성공하면 true, 계정이 없거나 실패하면 { ok: false, reason }을 돌려준다
async function loginWithSavedCredentials() {
  const credentials = getDecryptedCredentials()
  if (!credentials) return { ok: false, reason: null }

  // 로그인 실패 시 사이트가 alert()를 띄우는데, 숨김 창에서는 닫을 수 없는 대화상자가
  // 되어버린다. preload에서 alert를 콘솔 출력으로 바꿔두고 그 메시지를 실패 사유로 쓴다
  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      partition: PARTITION,
      preload: join(__dirname, '../preload/login.js'),
      contextIsolation: false,
      sandbox: true
    }
  })

  let alertMessage = null
  win.webContents.on('console-message', (event) => {
    const message = event.message ?? ''
    if (message.startsWith(ALERT_LOG_PREFIX)) alertMessage = message.slice(ALERT_LOG_PREFIX.length)
  })

  try {
    // 로그인 페이지로 리다이렉트되는 과정에서 loadURL이 ERR_ABORTED로 거부될 수 있어 무시한다
    await win.loadURL(`${ORIGIN}/`).catch(() => {})

    const hasForm = () =>
      win.webContents.executeJavaScript(
        `!!(document.querySelector('#login_user_id') && document.querySelector('#login_user_password'))`
      )

    const ready = await waitFor(
      async () => isLoggedInUrl(win.webContents.getURL()) || (await hasForm()),
      AUTO_LOGIN_TIMEOUT_MS
    )
    if (!ready) return { ok: false, reason: '로그인 페이지를 불러오지 못했습니다' }

    if (!isLoggedInUrl(win.webContents.getURL())) {
      await win.webContents.executeJavaScript(
        `(() => {
          const idField = document.querySelector('#login_user_id')
          const passwordField = document.querySelector('#login_user_password')
          idField.value = ${JSON.stringify(credentials.id)}
          passwordField.value = ${JSON.stringify(credentials.password)}
          if (typeof window.OnLogon === 'function') window.OnLogon()
          else idField.form.submit()
        })()`
      )

      await waitFor(
        () => alertMessage !== null || isLoggedInUrl(win.webContents.getURL()),
        AUTO_LOGIN_TIMEOUT_MS
      )
    }

    if (await isAuthenticated()) return { ok: true }
    return { ok: false, reason: alertMessage ?? '저장된 계정으로 로그인하지 못했습니다' }
  } catch (err) {
    return { ok: false, reason: err.message }
  } finally {
    win.destroy()
  }
}

let loginWindow = null
let loginWindowPromise = null

// 사용자가 직접 로그인하는 창. 로그인에 성공하면 true, 창을 그냥 닫으면 false
export function openLoginWindow() {
  if (loginWindowPromise) {
    loginWindow?.show()
    loginWindow?.focus()
    return loginWindowPromise
  }

  loginWindowPromise = new Promise((resolve) => {
    loginWindow = new BrowserWindow({
      width: 480,
      height: 720,
      title: '경희대학교 로그인',
      autoHideMenuBar: true,
      webPreferences: { partition: PARTITION, sandbox: true }
    })

    let settled = false
    const finish = (result) => {
      if (settled) return
      settled = true
      loginWindowPromise = null
      const win = loginWindow
      loginWindow = null
      if (win && !win.isDestroyed()) win.destroy()
      resolve(result)
    }

    const checkLoggedIn = async () => {
      if (settled || !loginWindow || loginWindow.isDestroyed()) return
      if (!isLoggedInUrl(loginWindow.webContents.getURL())) return
      if (await isAuthenticated()) {
        await persistSessionCookies()
        finish(true)
      }
    }

    loginWindow.webContents.on('did-navigate', checkLoggedIn)
    loginWindow.webContents.on('did-finish-load', checkLoggedIn)
    loginWindow.on('closed', () => finish(false))

    loginWindow.loadURL(`${ORIGIN}/`).catch(() => {})
    app.focus({ steal: true })
  })

  return loginWindowPromise
}

let ensurePromise = null

// 로그인된 세션을 보장한다. 세션이 살아있으면 그대로, 만료됐으면 저장된 계정으로
// 조용히 다시 로그인하고, 그것도 안 되면(interactive일 때만) 로그인 창을 띄운다
export function ensureAuthenticated({ interactive = false } = {}) {
  if (ensurePromise) return ensurePromise

  ensurePromise = (async () => {
    if (await isAuthenticated()) return

    const auto = await loginWithSavedCredentials()
    if (auto.ok) {
      await persistSessionCookies()
      return
    }

    if (interactive && (await openLoginWindow())) return

    throw new LoginRequiredError(auto.reason ?? undefined)
  })().finally(() => {
    ensurePromise = null
  })

  return ensurePromise
}

export async function getAuthStatus() {
  return { loggedIn: await isAuthenticated() }
}

export async function logout() {
  await getSession().clearStorageData({ storages: ['cookies'] })
  return getAuthStatus()
}

// ── LearningX(주차학습) API 토큰 ─────────────────────────────────────────

function decodeHtmlEntities(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

function readTokenExpiry(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))
    return typeof payload.exp === 'number' ? payload.exp * 1000 : 0
  } catch {
    return 0
  }
}

async function readLearningXToken() {
  const [cookie] = await getSession().cookies.get({ url: ORIGIN, name: 'xn_api_token' })
  return cookie?.value ?? null
}

// LearningX 토큰은 2시간짜리 JWT다. Canvas 세션만 살아있으면, 과목의 주차학습
// 외부 도구를 여는 요청(LTI launch)을 그대로 재현해 새 토큰을 받을 수 있다
async function refreshLearningXToken(courseId) {
  const ses = getSession()
  const launchPage = await ses.fetch(
    `${ORIGIN}/courses/${courseId}/external_tools/${WEEKLY_LEARNING_TOOL_ID}`
  )
  if (!launchPage.ok) throw new Error(`주차학습 도구를 열지 못했습니다 (${launchPage.status})`)

  const html = await launchPage.text()
  const form = html.match(/<form[^>]*id="tool_form"[^>]*>[\s\S]*?<\/form>/i)?.[0]
  const action = form?.match(/<form[^>]*\saction="([^"]+)"/i)?.[1]
  if (!form || !action) throw new Error('주차학습 도구의 실행 정보를 찾지 못했습니다')

  const body = new URLSearchParams()
  for (const [input] of form.matchAll(/<input\b[^>]*>/gi)) {
    const name = input.match(/\sname="([^"]*)"/i)?.[1]
    if (!name) continue
    body.append(
      decodeHtmlEntities(name),
      decodeHtmlEntities(input.match(/\svalue="([^"]*)"/i)?.[1] ?? '')
    )
  }

  const launched = await ses.fetch(decodeHtmlEntities(action), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  })
  if (!launched.ok) throw new Error(`주차학습 도구 실행에 실패했습니다 (${launched.status})`)
}

export async function getLearningXToken(courseId, { forceRefresh = false } = {}) {
  let token = forceRefresh ? null : await readLearningXToken()

  if (!token || readTokenExpiry(token) - Date.now() < 5 * 60 * 1000) {
    await refreshLearningXToken(courseId)
    token = await readLearningXToken()
  }

  if (!token) throw new Error('주차학습 인증 토큰을 받지 못했습니다')
  return token
}
