/**
 * grading.js — 동기화가 저장한 성적 반영 비율 읽기 전담
 * core.js에서만 호출됨.
 */

import fs from 'fs'
import { DATA_FILES } from './paths.js'

const GRADING_WEIGHTS_PATH = DATA_FILES.grading

function readGradingWeights() {
  if (!fs.existsSync(GRADING_WEIGHTS_PATH)) return []
  try {
    return JSON.parse(fs.readFileSync(GRADING_WEIGHTS_PATH, 'utf-8'))
  } catch {
    return []
  }
}

export function listGradingCourses() {
  return readGradingWeights()
    .filter((record) => record.weights?.length > 0)
    .map((record) => ({
      courseId: record.courseId,
      courseName: record.courseName,
      totalPercent: record.totalPercent,
      weights: record.weights.map((weight) => ({
        key: weight.key,
        label: weight.label,
        percent: weight.percent
      }))
    }))
    .sort((a, b) => a.courseName.localeCompare(b.courseName, 'ko'))
}
