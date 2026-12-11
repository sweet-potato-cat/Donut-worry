import { createElement } from 'react'
import { BiSolidBookAlt, BiSolidPencil, BiSolidVideo, BiSolidMegaphone } from 'react-icons/bi'
import BrandMark from '../common/BrandMark'
import Ring from './Ring'

const SECTORS = [
  { label: '강의자료', icon: BiSolidBookAlt },
  { label: '과제', icon: BiSolidPencil },
  { label: '동영상', icon: BiSolidVideo },
  { label: '공지', icon: BiSolidMegaphone }
]

// 메인 도넛. 가운데는 평소엔 목련 심볼, 섹터에 커서를 올리면 그 메뉴의 아이콘으로 바뀐다.
// 가운데를 누르면 과목을 고르는 서브 도넛으로 넘어간다
export default function Donut({ onHoverChange, initialCursor, onCenterClick }) {
  return (
    <Ring
      sectors={SECTORS}
      tone="crimson"
      onHoverChange={onHoverChange}
      initialCursor={initialCursor}
      onCenterClick={onCenterClick}
      renderCenter={(hoveredIndex) =>
        hoveredIndex === null ? (
          <BrandMark size={62} color="var(--khu-crimson)" />
        ) : (
          createElement(SECTORS[hoveredIndex].icon, { size: 44, color: 'var(--khu-crimson)' })
        )
      }
    />
  )
}
