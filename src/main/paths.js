/**
 * paths.js — 동기화 결과와 내려받은 강의자료가 저장되는 위치
 * (폴더 이름은 이전 버전에서 받아둔 자료를 그대로 쓰기 위해 유지한다)
 */

import path from 'path'
import { app } from 'electron'

export const DATA_ROOT = path.join(app.getPath('userData'), 'scraper-output')
export const COURSES_ROOT = path.join(DATA_ROOT, 'courses')

export const DATA_FILES = {
  assignments: path.join(DATA_ROOT, 'assignments.json'),
  notices: path.join(DATA_ROOT, 'notices.json'),
  videos: path.join(DATA_ROOT, 'weekly-learning-videos.json'),
  materials: path.join(DATA_ROOT, 'materials.json'),
  grading: path.join(DATA_ROOT, 'grading-weights.json')
}
