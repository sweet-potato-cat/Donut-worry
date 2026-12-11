import { useEffect, useMemo, useState } from 'react'

function roundTo2(value) {
  return Math.round(value * 100) / 100
}

export default function GradingCalculatorTab() {
  const [courses, setCourses] = useState([])
  const [courseId, setCourseId] = useState('')
  const [scores, setScores] = useState({})

  useEffect(() => {
    window.electron?.ipcRenderer.invoke('grading:listCourses').then((list) => {
      setCourses(list ?? [])
      if (list?.length) setCourseId(String(list[0].courseId))
    })
  }, [])

  const course = useMemo(
    () => courses.find((c) => String(c.courseId) === courseId),
    [courses, courseId]
  )

  const handleSelectCourse = (id) => {
    setCourseId(id)
    setScores({})
  }

  const handleScoreChange = (index, field, value) => {
    setScores((prev) => ({ ...prev, [index]: { ...prev[index], [field]: value } }))
  }

  const converted = useMemo(() => {
    if (!course) return 0
    return roundTo2(
      course.weights.reduce((sum, weight, index) => {
        const entry = scores[index] ?? {}
        const score = Number(entry.score)
        const max = entry.max === undefined || entry.max === '' ? 100 : Number(entry.max)
        if (!Number.isFinite(score) || !Number.isFinite(max) || max <= 0) return sum
        return sum + (score / max) * weight.percent
      }, 0)
    )
  }, [course, scores])

  if (courses.length === 0) {
    return (
      <div className="form-group">
        <div className="form-empty">
          아직 불러온 성적 반영비율이 없습니다. 메뉴 페이지에서 새로고침을 한 번 실행해 주세요.
        </div>
      </div>
    )
  }

  const mismatch = course && (course.totalPercent < 95 || course.totalPercent > 105)

  return (
    <>
      <div className="form-group">
        <div className="form-row">
          <div className="form-row__text">과목</div>
          <select
            className="mac-select"
            style={{ maxWidth: 320 }}
            value={courseId}
            onChange={(e) => handleSelectCourse(e.target.value)}
          >
            {courses.map((c) => (
              <option key={c.courseId} value={c.courseId}>
                {c.courseName}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className={`form-note ${mismatch ? 'form-note--danger' : ''}`}>
        {mismatch
          ? `인식된 반영비율 합이 ${course.totalPercent}%로 100%와 차이가 있어 환산 결과가 정확하지 않을 수 있습니다.`
          : '항목별 점수와 만점을 입력하면 100점 만점 기준으로 환산합니다. 만점을 비워 두면 100점으로 계산합니다.'}
      </div>

      {course && (
        <div className="form-group">
          {course.weights.map((weight, index) => (
            <div key={index} className="form-row">
              <div className="form-row__text truncate">{weight.label}</div>
              <span className="form-value">{weight.percent}%</span>
              <input
                className="mac-input mac-input--number"
                type="number"
                min="0"
                placeholder="점수"
                value={scores[index]?.score ?? ''}
                onChange={(e) => handleScoreChange(index, 'score', e.target.value)}
              />
              <span className="form-value">/</span>
              <input
                className="mac-input mac-input--number"
                type="number"
                min="0"
                placeholder="100"
                value={scores[index]?.max ?? ''}
                onChange={(e) => handleScoreChange(index, 'max', e.target.value)}
              />
            </div>
          ))}
          <div className="form-row">
            <div className="form-row__text" style={{ fontWeight: 700 }}>
              환산 점수
            </div>
            <span className="form-total">{converted}점</span>
          </div>
        </div>
      )}
    </>
  )
}
