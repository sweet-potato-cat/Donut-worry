// 경희대 목련 심볼. 색은 color(없으면 부모의 글자색)를 따른다
export default function BrandMark({ size = 28, color, className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`mark mark--magnolia ${className}`}
      style={{ width: size, color }}
    />
  )
}
