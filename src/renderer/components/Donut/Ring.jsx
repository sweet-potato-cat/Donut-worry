import { createElement, useState } from 'react'
import { getSectorPath, getSectorCenter, getSectorIndexAtPoint, polarToXY } from './donutMath'

const SIZE = 400
const CX = SIZE / 2
const CY = SIZE / 2
const OUTER_R = 186
const INNER_R = 64
const CENTER_R = 59
const SECTOR_GAP_DEG = 1.2
const LABEL_LINE_HEIGHT = 13

const TONES = {
  crimson: { base: 'var(--khu-crimson)', hover: 'var(--khu-crimson-bright)' },
  blue: { base: 'var(--khu-blue)', hover: 'var(--khu-blue-bright)' }
}

// 좁은 섹터 안에 들어가도록 라벨을 여러 줄로 나누고, 넘치면 말줄임표로 축약
function wrapLabel(text, maxChars, maxLines) {
  const words = String(text).split(' ')
  const lines = []
  let current = ''

  const flush = () => {
    if (current) lines.push(current)
    current = ''
  }

  for (const word of words) {
    let rest = word
    while (rest.length > maxChars) {
      flush()
      lines.push(rest.slice(0, maxChars))
      rest = rest.slice(maxChars)
    }
    if (!current) {
      current = rest
    } else if ((current + ' ' + rest).length <= maxChars) {
      current = current + ' ' + rest
    } else {
      flush()
      current = rest
    }
  }
  flush()

  if (lines.length <= maxLines) return lines

  const truncated = lines.slice(0, maxLines)
  const last = truncated[maxLines - 1]
  truncated[maxLines - 1] = last.length >= maxChars ? last.slice(0, maxChars - 1) + '…' : last + '…'
  return truncated
}

// 창이 다시 보일 때 마우스가 이미 섹터 위에 있으면(움직이지 않아 mouseenter가
// 발생하지 않는 경우) 커서 위치로 직접 초기 호버 섹터를 계산
function getInitialHoverIndex(cursor, sectorCount) {
  if (!cursor || !sectorCount) return null
  const offsetX = (window.innerWidth - SIZE) / 2
  const offsetY = (window.innerHeight - SIZE) / 2
  return getSectorIndexAtPoint(
    cursor.x - offsetX,
    cursor.y - offsetY,
    CX,
    CY,
    INNER_R,
    OUTER_R,
    sectorCount
  )
}

/**
 * 메인 도넛과 서브 도넛이 함께 쓰는 원형 메뉴.
 * sectors: [{ label, icon, alert }]
 * renderCenter(hoveredIndex): 가운데 원 안에 그릴 내용
 * onCenterClick: 가운데 원을 눌렀을 때(도넛 종류 전환)
 */
export default function Ring({
  sectors,
  tone = 'crimson',
  renderCenter,
  onHoverChange,
  initialCursor,
  onCenterClick
}) {
  // 초기 호버 상태를 렌더 중(동기)에 바로 부모에도 동기화한다. 이걸 useEffect로
  // 미루면, 창이 열리자마자 바로 단축키를 떼는 경우 확정 이벤트가 그 effect보다
  // 먼저 도착해 부모의 호버 상태가 아직 반영 안 된 채로 판정될 수 있음
  const [hoveredIndex, setHoveredIndex] = useState(() => {
    const initial = getInitialHoverIndex(initialCursor, sectors.length)
    onHoverChange?.(initial)
    return initial
  })

  const handleHover = (index) => {
    setHoveredIndex(index)
    onHoverChange?.(index)
  }

  const colors = TONES[tone] ?? TONES.crimson
  const sweep = 360 / sectors.length
  const gap = sectors.length > 1 ? SECTOR_GAP_DEG : 0
  // 섹터가 많아질수록 폭이 좁아지므로 글자 수와 아이콘 크기를 줄인다
  const dense = sectors.length > 6
  const maxChars = sectors.length <= 4 ? 8 : dense ? 5 : 6
  const fontSize = sectors.length <= 4 ? 12.5 : 11
  const iconSize = sectors.length <= 4 ? 32 : dense ? 20 : 24

  return (
    <div className="ring">
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        {sectors.map((sector, index) => {
          const startAngle = index * sweep + gap / 2
          const endAngle = (index + 1) * sweep - gap / 2
          const isHovered = hoveredIndex === index
          const path = getSectorPath(CX, CY, INNER_R, OUTER_R, startAngle, endAngle)
          const center = getSectorCenter(CX, CY, INNER_R, OUTER_R, startAngle, endAngle)
          const lines = wrapLabel(sector.label, maxChars, 3)
          const blockHeight = iconSize + 6 + lines.length * LABEL_LINE_HEIGHT
          const top = center.y - blockHeight / 2
          const edgeStart = polarToXY(CX, CY, OUTER_R - 2, startAngle)
          const edgeEnd = polarToXY(CX, CY, OUTER_R - 2, endAngle)

          return (
            <g
              key={index}
              onMouseEnter={() => handleHover(index)}
              onMouseLeave={() => handleHover(null)}
            >
              <path
                className="ring__sector"
                d={path}
                fill={isHovered ? colors.hover : colors.base}
              />
              {/* 선택된 섹터의 바깥 테두리를 금색으로 강조 */}
              {isHovered && (
                <path
                  d={`M ${edgeStart.x} ${edgeStart.y} A ${OUTER_R - 2} ${OUTER_R - 2} 0 ${
                    endAngle - startAngle > 180 ? 1 : 0
                  } 1 ${edgeEnd.x} ${edgeEnd.y}`}
                  fill="none"
                  stroke="var(--khu-gold)"
                  strokeWidth={4}
                  pointerEvents="none"
                />
              )}
              {createElement(sector.icon, {
                x: center.x - iconSize / 2,
                y: top,
                size: iconSize,
                color: '#fff',
                style: { pointerEvents: 'none' }
              })}
              {/* 처리할 항목이 남은 과목은 아이콘 오른쪽 위에 금색 점으로 표시 */}
              {sector.alert && (
                <circle
                  cx={center.x + iconSize / 2}
                  cy={top + 3}
                  r={5}
                  fill="var(--khu-gold)"
                  stroke={isHovered ? colors.hover : colors.base}
                  strokeWidth={2}
                  pointerEvents="none"
                />
              )}
              <text
                className="ring__label"
                x={center.x}
                y={top + iconSize + 6}
                textAnchor="middle"
                dominantBaseline="hanging"
                fontSize={fontSize}
              >
                {lines.map((line, lineIndex) => (
                  <tspan key={lineIndex} x={center.x} dy={lineIndex === 0 ? 0 : LABEL_LINE_HEIGHT}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          )
        })}

        <circle
          className={onCenterClick ? 'ring__hub ring__hub--button' : 'ring__hub'}
          cx={CX}
          cy={CY}
          r={CENTER_R}
          onClick={onCenterClick}
        />
      </svg>

      <div className="ring__center">{renderCenter?.(hoveredIndex)}</div>
    </div>
  )
}
