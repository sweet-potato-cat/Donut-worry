import BrandMark from '../common/BrandMark'
import SyncButton from '../common/SyncButton'

// 메뉴 페이지 공통 틀: 심볼 + 제목 + 요약, 오른쪽에 도구(전환 버튼·새로고침)
export default function PageShell({ title, summary, tools, category, onRefreshed, children }) {
  return (
    <div className="page">
      <header className="page__header">
        <BrandMark className="page__mark" size={30} />
        <span className="page__title">{title}</span>
        {summary && <span className="page__summary">{summary}</span>}
        <div className="page__tools">
          {tools}
          <SyncButton category={category} label={title} onRefreshed={onRefreshed} />
        </div>
      </header>
      <div className="page__body">
        <div className="page__column">{children}</div>
      </div>
    </div>
  )
}
