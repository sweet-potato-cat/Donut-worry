import { useState } from 'react'
import { BiCog, BiCommand, BiCalendarWeek, BiCalculator, BiUserCircle } from 'react-icons/bi'
import GeneralTab from './GeneralTab'
import ShortcutsTab from './ShortcutsTab'
import TimetableTab from './TimetableTab'
import GradingCalculatorTab from './GradingCalculatorTab'
import AccountTab from './AccountTab'

const TABS = [
  { id: 'general', label: '일반', icon: BiCog, Component: GeneralTab },
  { id: 'shortcuts', label: '단축키', icon: BiCommand, Component: ShortcutsTab },
  { id: 'timetable', label: '시간표', icon: BiCalendarWeek, Component: TimetableTab },
  { id: 'grading', label: '성적 계산기', icon: BiCalculator, Component: GradingCalculatorTab },
  { id: 'account', label: '계정', icon: BiUserCircle, Component: AccountTab }
]

export default function Preferences() {
  const [activeTab, setActiveTab] = useState('general')
  const active = TABS.find((tab) => tab.id === activeTab)

  return (
    <div className="prefs">
      <div className="prefs__toolbar">
        <div className="prefs__title">{active.label}</div>
        <div className="prefs__tabs" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={tab.id === activeTab}
              className="prefs__tab"
              onClick={() => setActiveTab(tab.id)}
            >
              <tab.icon size={22} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="prefs__content">
        <div className="prefs__pane">
          <active.Component />
        </div>
      </div>
    </div>
  )
}
