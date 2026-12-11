/**
 * courses.js — 강의자료 목록과 파일 열기 전담
 * 목록은 동기화가 저장해 둔 materials.json에서 읽고, 실제 파일은 사용자가 처음
 * 열 때 내려받아 userData에 보관한다(이후에는 받아둔 파일을 바로 연다).
 * core.js에서만 호출됨.
 */

import fs from 'fs'
import path from 'path'
import { shell } from 'electron'
import { COURSES_ROOT, DATA_FILES } from './paths.js'
import { downloadFile, resolveDownloadUrl } from './sync/api.js'
import { sanitizeFileName } from './sync/records.js'

function readMaterials() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILES.materials, 'utf8'))
  } catch {
    return []
  }
}

function materialPath(material) {
  return path.join(COURSES_ROOT, sanitizeFileName(material.courseName), material.fileName)
}

// 이전 학기 과목처럼 지금 목록에는 없지만 예전에 받아둔 파일도 계속 보이게 한다
const LOCAL_ID_PREFIX = 'local:'

function listLocalFiles(courseName) {
  const dir = path.join(COURSES_ROOT, sanitizeFileName(courseName))
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter(
        (entry) => entry.isFile() && !entry.name.startsWith('.') && !entry.name.endsWith('.part')
      )
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b, 'ko'))
  } catch {
    return []
  }
}

function listLocalCourseNames() {
  try {
    return fs
      .readdirSync(COURSES_ROOT, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
  } catch {
    return []
  }
}

// 주차학습에 올라온 순서대로, 그 뒤에 목록에 없는 받아둔 파일을 붙여 돌려준다
export function listCourseFiles(courseName) {
  const listed = readMaterials().filter((material) => material.courseName === courseName)
  const listedNames = new Set(listed.map((material) => material.fileName))
  const localNames = listLocalFiles(courseName)
  const localNameSet = new Set(localNames)

  return [
    ...listed.map((material) => ({
      id: material.id,
      name: material.fileName,
      downloaded: localNameSet.has(material.fileName)
    })),
    ...localNames
      .filter((name) => !listedNames.has(name))
      .map((name) => ({
        id: `${LOCAL_ID_PREFIX}${courseName}/${name}`,
        name,
        downloaded: true
      }))
  ]
}

export function listCourses() {
  const names = new Set([
    ...readMaterials().map((material) => material.courseName),
    ...listLocalCourseNames()
  ])

  return Array.from(names)
    .map((name) => ({ name, fileCount: listCourseFiles(name).length }))
    .filter((course) => course.fileCount > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
}

// 같은 파일을 연달아 눌러도 다운로드는 한 번만 진행되게 한다
const downloadsInFlight = new Map()

async function downloadMaterial(material, destination) {
  const downloadUrl = await resolveDownloadUrl(material.contentId)
  if (!downloadUrl) throw new Error('이 자료는 내려받을 수 없는 형식입니다')
  await downloadFile(downloadUrl, destination)
}

async function openPath(target) {
  const result = await shell.openPath(target)
  if (result) throw new Error(result)
}

function resolveLocalFile(id) {
  const target = path.resolve(COURSES_ROOT, id.slice(LOCAL_ID_PREFIX.length))
  const relative = path.relative(COURSES_ROOT, target)
  if (relative.startsWith('..') || path.isAbsolute(relative) || !fs.existsSync(target)) {
    throw new Error('파일을 찾을 수 없습니다')
  }
  return target
}

export async function openCourseFile(id) {
  if (String(id).startsWith(LOCAL_ID_PREFIX)) return openPath(resolveLocalFile(String(id)))

  const material = readMaterials().find((item) => item.id === String(id))
  if (!material) throw new Error('강의자료를 찾을 수 없습니다. 새로고침 후 다시 시도해주세요')

  const destination = materialPath(material)

  if (!fs.existsSync(destination)) {
    if (!downloadsInFlight.has(destination)) {
      downloadsInFlight.set(
        destination,
        downloadMaterial(material, destination).finally(() => downloadsInFlight.delete(destination))
      )
    }
    await downloadsInFlight.get(destination)
  }

  await openPath(destination)
}
