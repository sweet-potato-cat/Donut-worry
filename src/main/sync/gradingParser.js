/**
 * gradingParser.js — 수업계획서 본문 텍스트에서 성적 반영 비율을 뽑아내는 순수 함수 모음
 */

const gradingSectionPattern =
  /성적|평가|반영|출석|과제|중간|기말|퀴즈|시험|발표|토론|프로젝트|실습|태도|참여/i
const gradingItemPatterns = [
  ['attendance', /출석|출결|attendance/i],
  ['assignment', /과제|숙제|assignment|homework/i],
  ['midterm', /중간|midterm/i],
  ['final', /기말|final/i],
  ['quiz', /퀴즈|quiz/i],
  ['presentation', /발표|presentation/i],
  ['project', /프로젝트|project/i],
  ['discussion', /토론|discussion/i],
  ['practice', /실습|practice|lab/i],
  ['participation', /참여|태도|participation|attitude/i],
  ['etc', /기타|etc|other/i]
]
const gradingKeywordPattern =
  /출석|출결|과제|숙제|중간(?:고사)?|기말(?:고사)?|퀴즈|발표|프로젝트|토론|실습|참여|태도|기타|attendance|assignment|homework|midterm|final|quiz|presentation|project|discussion|practice|lab|participation|attitude|etc|other/gi

function pickBestGradingSnapshot(snapshots) {
  return snapshots
    .filter((snapshot) => snapshot?.text)
    .map((snapshot) => ({
      ...snapshot,
      score: calculateGradingTextScore(snapshot.text)
    }))
    .sort((a, b) => b.score - a.score || b.text.length - a.text.length)[0]
}

function calculateGradingTextScore(text) {
  const normalizedText = normalizeText(text)
  const percentCount = normalizedText.match(/\d+(?:\.\d+)?\s*%/g)?.length ?? 0
  const keywordCount = gradingItemPatterns.filter(([, pattern]) =>
    pattern.test(normalizedText)
  ).length
  const sectionBonus = gradingSectionPattern.test(normalizedText) ? 5 : 0

  return percentCount * 4 + keywordCount * 2 + sectionBonus
}

function parseGradingWeights(text) {
  const normalizedText = extractGradingRelevantText(text)
  const weightsByKey = new Map()
  const compactPairs = parseCompactWeightPairs(normalizedText)

  for (const pair of compactPairs) {
    addWeight(weightsByKey, pair)
  }

  const lines = normalizedText
    .split(/(?:\r?\n| {2,}|(?<=%)\s+)/)
    .map((line) => line.trim())
    .filter(Boolean)

  for (const line of lines) {
    const percentMatch = line.match(/(\d+(?:\.\d+)?)\s*%/)

    if (!percentMatch || !gradingSectionPattern.test(line)) {
      continue
    }

    const label = extractGradingLabel(line, percentMatch.index ?? 0)

    addWeight(weightsByKey, {
      key: classifyGradingItem(label),
      label,
      percent: Number(percentMatch[1]),
      rawText: line
    })
  }

  return [...weightsByKey.values()].sort((a, b) => a.label.localeCompare(b.label, 'ko'))
}

function extractGradingRelevantText(text) {
  const normalizedText = normalizeText(text)
  const startPattern = /평가\s*방법|평가\s*항목|평가\s*비율|성적\s*평가|성적\s*반영/i
  const endPattern = /주별\s*강의|주차|교재|참고\s*자료|수업\s*안내|장애\s*학생|COPYRIGHT/i
  const startMatch = normalizedText.match(startPattern)

  if (!startMatch || startMatch.index === undefined) {
    return normalizedText
  }

  const afterStart = normalizedText.slice(startMatch.index)
  const endMatch = afterStart.match(endPattern)

  if (!endMatch || endMatch.index === undefined || endMatch.index < 20) {
    return afterStart
  }

  return afterStart.slice(0, endMatch.index)
}

function parseCompactWeightPairs(text) {
  const results = []
  const percentPattern = /(\d+(?:\.\d+)?)\s*%/g
  let match

  while ((match = percentPattern.exec(text))) {
    const percentIndex = match.index
    const beforePercent = text.slice(Math.max(0, percentIndex - 80), percentIndex)
    const label = findNearestGradingLabel(beforePercent)

    if (!label) {
      continue
    }

    results.push({
      key: classifyGradingItem(label),
      label,
      percent: Number(match[1]),
      rawText: normalizeText(`${label} ${match[0]}`)
    })
  }

  return results
}

function findNearestGradingLabel(text) {
  const matches = [...text.matchAll(gradingKeywordPattern)]
  const nearestMatch = matches.at(-1)

  return normalizeText(nearestMatch?.[0] ?? '')
}

function addWeight(weightsByKey, weight) {
  if (!Number.isFinite(weight.percent)) {
    return
  }

  const key = weight.key === 'unknown' ? `${weight.label}:${weight.percent}` : weight.key
  const existing = weightsByKey.get(key)

  if (!existing || weight.rawText.length < existing.rawText.length) {
    weightsByKey.set(key, weight)
  }
}

function extractGradingLabel(line, percentIndex) {
  const beforePercent = line.slice(0, percentIndex)
  const nearestLabel = findNearestGradingLabel(beforePercent)

  return normalizeText(nearestLabel || beforePercent.split(/\s+/).slice(-3).join(' '))
}

function classifyGradingItem(label) {
  for (const [key, pattern] of gradingItemPatterns) {
    if (pattern.test(label)) {
      return key
    }
  }

  return 'unknown'
}

function calculateTotalPercent(weights) {
  return Number(weights.reduce((sum, weight) => sum + Number(weight.percent ?? 0), 0).toFixed(2))
}

function normalizeText(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

export { calculateTotalPercent, parseGradingWeights, pickBestGradingSnapshot }
