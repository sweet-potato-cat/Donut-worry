import { BiChevronDown } from 'react-icons/bi'

// 접었다 펼 수 있는 묶음(과목 또는 공지 유형)
export default function Group({ name, badge, open, onToggle, children }) {
  return (
    <section className={`group ${open ? 'group--open' : ''}`}>
      <button className="group__header" onClick={onToggle} aria-expanded={open}>
        <span className="group__name truncate">{name}</span>
        {badge}
        <BiChevronDown size={18} className="group__chevron" />
      </button>
      {open && <div className="group__items">{children}</div>}
    </section>
  )
}
